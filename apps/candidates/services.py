"""
apps/candidates/services.py

BackgroundCheckService  — the single entry-point for all verification logic.

Responsibilities
────────────────
• Decide whether a verification can be reused (hashes match, status=VERIFIED).
• Run only the sub-checks that are PENDING (or all, if force=True).
• Write results back to CandidateVerification and log every run.

Boundary rule
─────────────
This service is PROFILE-ONLY.  It knows nothing about Application models,
stage advancement, or any other app.  Its only job is to assess and record
the verification state on the candidate's profile.

Callers that need to act on the result (e.g. advance a stage) must do so
themselves after run_checks() returns.  See apps/candidates/tasks.py —
the Celery task is the integration point that reads the result and calls
into ApplicationService when needed.

Called from:
  – apps/candidates/tasks.py  (Celery, async — owns the cross-app logic)
  – apps/applications/services.py  (sync fast-path: is_verified() only)
  – apps/candidates/views.py  (admin override)
"""
import logging
import time

from django.db import transaction
from django.utils import timezone

logger = logging.getLogger('apps.candidates.verification')


class BackgroundCheckService:

    # ── Public interface ──────────────────────────────────────────────────────

    @classmethod
    def get_or_create(cls, candidate):
        """Return (CandidateVerification, created)."""
        from .models import CandidateVerification
        return CandidateVerification.objects.get_or_create(candidate=candidate)

    @classmethod
    def is_verified(cls, candidate) -> bool:
        """
        Fast-path read: returns True only when BOTH sub-checks are VERIFIED
        AND stored data-hashes still match current profile rows.
        
        IMPORTANT: This method has a side-effect — it calls invalidate_*() if
        data has drifted. This is intentional to keep verification state consistent
        on read, but callers should be aware that this may trigger a DB write.
        Consider calling check_and_invalidate_stale() explicitly if you need
        a pure read with deferred invalidation.        
        """
        from .models import CandidateVerification
        try:
            v = CandidateVerification.objects.get(candidate=candidate)
        except CandidateVerification.DoesNotExist:
            return False

        if not v.is_fully_verified:
            return False

        profile = getattr(candidate, 'candidate_profile', None)
        if not profile:
            return False

        edu_hash = CandidateVerification.compute_education_hash(profile)
        emp_hash = CandidateVerification.compute_employment_hash(profile)

        stale = False
        if edu_hash != v.education_data_hash:
            v.invalidate_education()
            stale = True
        if emp_hash != v.employment_data_hash:
            v.invalidate_employment()
            stale = True

        return not stale

    @classmethod
    def has_sufficient_data(cls, candidate) -> tuple[bool, list[str]]:
        """
        Returns (ok, missing_fields).
        A candidate needs at least one Education and one WorkExperience row.
        """
        missing = []
        profile = getattr(candidate, 'candidate_profile', None)
        if not profile:
            return False, ['candidate_profile']
        if not profile.education.exists():
            missing.append('education')
        if not profile.experiences.exists():
            missing.append('work_experience')
        return (len(missing) == 0), missing

    # @classmethod
    # def run_checks(
    #     cls,
    #     candidate,
    #     triggered_by: str = 'system',
    #     force: bool = False,
    # ):
    #     """
    #     Execute pending sub-checks for this candidate.

    #     Algorithm
    #     ─────────
    #     1. Ensure sufficient profile data exists; if not, return early.
    #     2. Mark overall IN_PROGRESS.
    #     3. For each sub-check:
    #        • If already VERIFIED and hash unchanged and not forced → log SKIPPED.
    #        • Otherwise → run the check, write result, log it.
    #     4. Sync overall_status; persist.

    #     Returns the updated CandidateVerification.

    #     NOTE: does NOT touch Application in any way.  The calling task
    #     (run_background_check) reads .is_fully_verified on the returned
    #     object and delegates to ApplicationService if needed.
    #     """
    #     from .models import CandidateVerification, VerificationCheckLog

    #     verification, _ = cls.get_or_create(candidate)

    #     ok, missing = cls.has_sufficient_data(candidate)
    #     if not ok:
    #         logger.info(
    #             f"[BGCheck] Candidate {candidate.id} missing data {missing} — deferred."
    #         )
    #         return verification

    #     profile = candidate.candidate_profile
        
    #     # ── Mark in-progress ─────────────────────────────────────────────────
    #     # ── Wrap entire run in a transaction to prevent partial-state reads ─────
    #     verification.overall_status = CandidateVerification.Status.IN_PROGRESS
    #     verification.save(update_fields=['overall_status', 'updated_at'])

    #     # ── Education ────────────────────────────────────────────────────────
    #     edu_hash = CandidateVerification.compute_education_hash(profile)
    #     if not force and cls._sub_still_valid(verification, 'education', edu_hash):
    #         cls._write_log(
    #             verification, VerificationCheckLog.CheckType.EDUCATION,
    #             VerificationCheckLog.Result.SKIPPED,
    #             'Reusing cached verified result.',
    #             triggered_by=triggered_by,
    #         )
    #     else:
    #         result, notes, raw, ms = cls._run_education_check(profile)
    #         cls._apply_sub_result(
    #             verification, 'education', result, notes,
    #             edu_hash if result == VerificationCheckLog.Result.PASSED else '',
    #         )
    #         cls._write_log(
    #             verification, VerificationCheckLog.CheckType.EDUCATION,
    #             result, notes, raw=raw, duration_ms=ms,
    #             triggered_by=triggered_by,
    #         )

    #     # ── Employment ───────────────────────────────────────────────────────
    #     emp_hash = CandidateVerification.compute_employment_hash(profile)
    #     if not force and cls._sub_still_valid(verification, 'employment', emp_hash):
    #         cls._write_log(
    #             verification, VerificationCheckLog.CheckType.EMPLOYMENT,
    #             VerificationCheckLog.Result.SKIPPED,
    #             'Reusing cached verified result.',
    #             triggered_by=triggered_by,
    #         )
    #     else:
    #         result, notes, raw, ms = cls._run_employment_check(profile)
    #         cls._apply_sub_result(
    #             verification, 'employment', result, notes,
    #             emp_hash if result == VerificationCheckLog.Result.PASSED else '',
    #         )
    #         cls._write_log(
    #             verification, VerificationCheckLog.CheckType.EMPLOYMENT,
    #             result, notes, raw=raw, duration_ms=ms,
    #             triggered_by=triggered_by,
    #         )

    #     # ── Finalise ──────────────────────────────────────────────────────────
    #     verification.last_checked_at = timezone.now()
    #     verification._sync_overall()
    #     verification.save(update_fields=['overall_status', 'last_checked_at', 'updated_at'])

    #     logger.info(
    #         f"[BGCheck] Candidate {candidate.id} → overall={verification.overall_status}"
    #     )

    #     # Caller (the Celery task) decides what to do with the result.
    #     return verification

    # # ── Check implementations ─────────────────────────────────────────────────
    # # These validate internal profile data.  Swap in a third-party provider
    # # (Checkr, Sterling, etc.) by replacing just these two methods.

    @classmethod
    def run_checks(
        cls,
        candidate,
        triggered_by: str = 'system',
        force: bool = False,
    ):
        """
        Execute pending sub-checks for this candidate.

        Algorithm
        ─────────
        1. Ensure sufficient profile data exists; if not, return early.
        2. Mark overall IN_PROGRESS.
        3. For each sub-check:
           • If already VERIFIED and hash unchanged and not forced → log SKIPPED.
           • Otherwise → run the check, write result, log it.
        4. Sync overall_status; persist.

        Returns the updated CandidateVerification.

        NOTE: does NOT touch Application in any way.  The calling task
        (run_background_check) reads .is_fully_verified on the returned
        object and delegates to ApplicationService if needed.
        """
        from .models import CandidateVerification, VerificationCheckLog

        verification, _ = cls.get_or_create(candidate)

        ok, missing = cls.has_sufficient_data(candidate)
        if not ok:
            logger.info(
                f"[BGCheck] Candidate {candidate.id} missing data {missing} — deferred."
            )
            return verification

        profile = candidate.candidate_profile

        # ── Wrap entire run in a transaction to prevent partial-state reads ─────
        with transaction.atomic():
            return cls._run_checks_inner(verification, profile, triggered_by, force)

    # ── Check implementations ─────────────────────────────────────────────────
    # These validate internal profile data.  Swap in a third-party provider
    # (Checkr, Sterling, etc.) by replacing just these two methods.

    @classmethod
    def _run_checks_inner(cls, verification, profile, triggered_by, force):
        """
        Atomic inner implementation — called only from run_checks() inside a
        transaction.atomic() block.

        Runs all sub-checks, writes logs, syncs overall_status, and returns
        the updated CandidateVerification.
        """
        from .models import CandidateVerification, VerificationCheckLog

        # ── Mark in-progress ─────────────────────────────────────────────────
        verification.overall_status = CandidateVerification.Status.IN_PROGRESS
        verification.save(update_fields=['overall_status', 'updated_at'])

        # ── Education ────────────────────────────────────────────────────────
        edu_hash = CandidateVerification.compute_education_hash(profile)
        if not force and cls._sub_still_valid(verification, 'education', edu_hash):
            cls._write_log(
                verification, VerificationCheckLog.CheckType.EDUCATION,
                VerificationCheckLog.Result.SKIPPED,
                'Reusing cached verified result.',
                triggered_by=triggered_by,
            )
        else:
            result, notes, raw, ms = cls._run_education_check(profile)
            cls._apply_sub_result(
                verification, 'education', result, notes,
                edu_hash if result == VerificationCheckLog.Result.PASSED else '',
            )
            cls._write_log(
                verification, VerificationCheckLog.CheckType.EDUCATION,
                result, notes, raw=raw, duration_ms=ms,
                triggered_by=triggered_by,
            )

        # ── Employment ───────────────────────────────────────────────────────
        emp_hash = CandidateVerification.compute_employment_hash(profile)
        if not force and cls._sub_still_valid(verification, 'employment', emp_hash):
            cls._write_log(
                verification, VerificationCheckLog.CheckType.EMPLOYMENT,
                VerificationCheckLog.Result.SKIPPED,
                'Reusing cached verified result.',
                triggered_by=triggered_by,
            )
        else:
            result, notes, raw, ms = cls._run_employment_check(profile)
            cls._apply_sub_result(
                verification, 'employment', result, notes,
                emp_hash if result == VerificationCheckLog.Result.PASSED else '',
            )
            cls._write_log(
                verification, VerificationCheckLog.CheckType.EMPLOYMENT,
                result, notes, raw=raw, duration_ms=ms,
                triggered_by=triggered_by,
            )

        # ── Finalise ──────────────────────────────────────────────────────────
        verification.last_checked_at = timezone.now()
        verification._sync_overall()
        verification.save(update_fields=['overall_status', 'last_checked_at', 'updated_at'])

        logger.info(
            f"[BGCheck] Candidate {profile.user_id} → overall={verification.overall_status}"
        )

        return verification

    
    @staticmethod
    def _run_education_check(profile) -> tuple[str, str, dict, int]:
        """Returns (result, notes, raw_dict, duration_ms)."""
        from .models import VerificationCheckLog
        start  = time.monotonic()
        errors = []

        # for edu in profile.education.all():

        # Use prefetch to avoid N+1; caller (run_checks) should prefetch     
        # education and experiences on the profile queryset.
        education_qs = profile.education.all()
        for edu in education_qs:
            if not edu.school or not edu.degree:
                errors.append(f"Incomplete record id={edu.id}")
            if edu.start_year and edu.end_year and edu.end_year < edu.start_year:
                errors.append(f"Invalid year range id={edu.id}")

        ms  = int((time.monotonic() - start) * 1000)
        raw = {'checked': profile.education.count(), 'errors': errors, 'duration_ms': ms}

        if errors:
            return VerificationCheckLog.Result.FAILED, '; '.join(errors), raw, ms
        return VerificationCheckLog.Result.PASSED, 'All education records verified.', raw, ms

    @staticmethod
    def _run_employment_check(profile) -> tuple[str, str, dict, int]:
        """Returns (result, notes, raw_dict, duration_ms)."""
        from .models import VerificationCheckLog
        start  = time.monotonic()
        errors = []

        for exp in profile.experiences.all():
            if not exp.company or not exp.title:
                errors.append(f"Incomplete record id={exp.id}")
            if not exp.current and exp.end_date and exp.end_date < exp.start_date:
                errors.append(f"Invalid date range id={exp.id}")

        ms  = int((time.monotonic() - start) * 1000)
        raw = {'checked': profile.experiences.count(), 'errors': errors, 'duration_ms': ms}

        if errors:
            return VerificationCheckLog.Result.FAILED, '; '.join(errors), raw, ms
        return VerificationCheckLog.Result.PASSED, 'All employment records verified.', raw, ms

    # ── Internal helpers ──────────────────────────────────────────────────────

    @staticmethod
    def _sub_still_valid(verification, sub: str, current_hash: str) -> bool:
        """True when the sub-check is VERIFIED and the data hasn't changed."""
        from .models import CandidateVerification
        if sub == 'education':
            return (
                verification.education_status == CandidateVerification.Status.VERIFIED
                and verification.education_data_hash == current_hash
            )
        return (
            verification.employment_status == CandidateVerification.Status.VERIFIED
            and verification.employment_data_hash == current_hash
        )

    @staticmethod
    def _apply_sub_result(verification, sub: str, result: str, notes: str, data_hash: str):
        """Write result fields for one sub-check; does NOT call .save() on overall."""
        from .models import CandidateVerification, VerificationCheckLog

        status_map = {
            VerificationCheckLog.Result.PASSED:       CandidateVerification.Status.VERIFIED,
            VerificationCheckLog.Result.FAILED:       CandidateVerification.Status.FAILED,
            VerificationCheckLog.Result.INCONCLUSIVE: CandidateVerification.Status.MANUAL_REVIEW,
        }
        new_status = status_map.get(result)
        if new_status is None:
            return   # SKIPPED — leave sub-check status unchanged

        now = timezone.now()
        if sub == 'education':
            verification.education_status    = new_status
            verification.education_notes     = notes
            verification.education_data_hash = data_hash
            if new_status == CandidateVerification.Status.VERIFIED:
                verification.education_verified_at = now
            verification.save(update_fields=[
                'education_status', 'education_notes', 'education_data_hash',
                'education_verified_at', 'updated_at',
            ])
        else:
            verification.employment_status    = new_status
            verification.employment_notes     = notes
            verification.employment_data_hash = data_hash
            if new_status == CandidateVerification.Status.VERIFIED:
                verification.employment_verified_at = now
            verification.save(update_fields=[
                'employment_status', 'employment_notes', 'employment_data_hash',
                'employment_verified_at', 'updated_at',
            ])

    @staticmethod
    def _write_log(
        verification,
        check_type: str,
        result: str,
        notes: str = '',
        raw: dict = None,
        duration_ms: int = 0,
        triggered_by: str = 'system',
    ):
        from .models import VerificationCheckLog
        return VerificationCheckLog.objects.create(
            verification=verification,
            check_type=check_type,
            result=result,
            notes=notes,
            triggered_by=triggered_by,
            raw_response=raw or {},
            duration_ms=duration_ms,
        )