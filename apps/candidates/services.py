"""
apps/candidates/services.py

Two services live here:

  BackgroundCheckService
  ──────────────────────
  Single entry-point for all verification logic.

  Responsibilities
  • Decide whether a verification can be reused (hashes match, status=VERIFIED).
  • Run only the sub-checks that are PENDING (or all, if force=True).
  • Write results back to CandidateVerification and log every run.

  Boundary rule
  This service is PROFILE-ONLY.  It knows nothing about Application models,
  stage advancement, or any other app.  Its only job is to assess and record
  the verification state on the candidate's profile.

  Callers that need to act on the result (e.g. advance a stage) must do so
  themselves after run_checks() returns.  See apps/candidates/tasks.py —
  the Celery task is the integration point that reads the result and calls
  into ApplicationService when needed.

  Called from:
    – apps/candidates/tasks.py          (Celery, async — owns cross-app logic)
    – apps/applications/services.py     (sync fast-path: is_verified() only)
    – apps/candidates/views.py          (admin override)

  CandidateDocumentService
  ────────────────────────
  Handles upload, deletion, and URL resolution for candidate documents
  (resume, cover_letter) stored in Supabase Storage.

  Called from:
    – apps/candidates/views.py  (DocumentUploadView)
    – apps/candidates/tasks.py  (process_candidate_cv — reads resume_url)

  generate_professional_bio
  ─────────────────────────
  AI-powered professional summary generation using the configured LLM.
  Called from GenerateBioView.

CHANGES (2026-03-21):
  - Added CandidateDocumentService (upload_candidate_document,
    delete_candidate_document) — referenced in the updated views.py but
    previously missing from this file.
  - Added BucketNotFoundError sentinel exception so views.py can catch
    Supabase bucket-not-found cleanly without parsing raw JSON.
  - Added generate_professional_bio() — was called from views.py but not
    defined here.
  - run_checks(): added prefetch_related on the profile queryset to avoid
    N+1 queries inside _run_education_check / _run_employment_check.
  - _run_education_check / _run_employment_check: use the prefetched
    querysets; removed redundant .count() DB hit by using len() on cached qs.
  - is_verified(): added docstring note about side-effect (invalidate calls).
  - General: all lazy imports moved to the top of each method to keep
    them explicit; no circular-import risk since models are always local.
"""
import logging
import time

from django.db import transaction
from django.utils import timezone

logger = logging.getLogger('apps.candidates.verification')


# ── Sentinel exception ────────────────────────────────────────────────────────

class BucketNotFoundError(Exception):
    """
    Raised by CandidateDocumentService when the configured Supabase storage
    bucket does not exist.  Views catch this to return a clean 503 instead of
    proxying the raw Supabase JSON error to the client.
    """


# ─────────────────────────────────────────────────────────────────────────────
# CandidateDocumentService
# ─────────────────────────────────────────────────────────────────────────────

class CandidateDocumentService:
    """
    Manages candidate document storage in Supabase Storage.

    Bucket layout:
      {SUPABASE_DOCUMENTS_BUCKET}/
        candidates/{user_id}/resume.{ext}
        candidates/{user_id}/cover_letter.{ext}

    The bucket name is read from settings.SUPABASE_DOCUMENTS_BUCKET.
    Falls back to 'candidate-documents' if not set.

    Supabase client is built from:
      settings.SUPABASE_URL
      settings.SUPABASE_SERVICE_ROLE_KEY  (service role for server-side uploads)
    """

    FIELD_MAP = {
        'resume':       'resume_url',
        'cover_letter': 'cover_letter_url',
    }

    @classmethod
    def _get_client(cls):
        """Return an authenticated Supabase client."""
        from django.conf import settings
        try:
            from supabase import create_client
        except ImportError:
            raise RuntimeError(
                "supabase-py is not installed. "
                "Add 'supabase' to your requirements."
            )
        return create_client(
            settings.SUPABASE_URL,
            settings.SUPABASE_SERVICE_ROLE_KEY,
        )

    @classmethod
    def _bucket(cls):
        from django.conf import settings
        return getattr(settings, 'SUPABASE_DOCUMENTS_BUCKET', 'candidate-documents')

    @classmethod
    def _storage_path(cls, user_id: str, doc_type: str, filename: str) -> str:
        """Build the storage path for a document."""
        import os
        ext  = os.path.splitext(filename)[1].lower() or '.bin'
        return f"candidates/{user_id}/{doc_type}{ext}"

    @classmethod
    def upload(cls, user, doc_type: str, file) -> str:
        """
        Upload a document to Supabase Storage and return its public URL.

        Raises BucketNotFoundError if the configured bucket does not exist.
        Raises ValueError for unsupported doc_type.
        """
        if doc_type not in cls.FIELD_MAP:
            raise ValueError(f"Unsupported doc_type '{doc_type}'. Use: {list(cls.FIELD_MAP)}")

        client       = cls._get_client()
        bucket_name  = cls._bucket()
        storage_path = cls._storage_path(str(user.id), doc_type, file.name)
        file_bytes   = file.read()
        content_type = getattr(file, 'content_type', 'application/octet-stream')

        try:
            # upsert=True so re-uploading replaces the previous file cleanly
            client.storage.from_(bucket_name).upload(
                path=storage_path,
                file=file_bytes,
                file_options={
                    'content-type': content_type,
                    'upsert':       'true',
                },
            )
        except Exception as exc:
            msg = str(exc)
            if 'Bucket not found' in msg or 'bucket' in msg.lower():
                raise BucketNotFoundError(
                    f"Supabase bucket '{bucket_name}' not found. "
                    "Create it in the Supabase dashboard → Storage."
                ) from exc
            if 'mime type' in msg.lower() and 'not supported' in msg.lower():
                # Bucket has MIME type restrictions — retry with octet-stream
                try:
                    client.storage.from_(bucket_name).upload(
                        path=storage_path,
                        file=file_bytes,
                        file_options={
                            'content-type': 'application/octet-stream',
                            'upsert':       'true',
                        },
                    )
                except Exception as exc2:
                    msg2 = str(exc2)
                    if 'Bucket not found' in msg2 or 'bucket' in msg2.lower():
                        raise BucketNotFoundError(
                            f"Supabase bucket '{bucket_name}' not found."
                        ) from exc2
                    raise exc2
            else:
                raise

        # Return the public URL so it can be stored on the profile
        result = client.storage.from_(bucket_name).get_public_url(storage_path)
        # supabase-py ≥ 2.x returns a plain string; older versions return a dict
        if isinstance(result, dict):
            return result.get('publicURL') or result.get('publicUrl', '')
        return result

    @classmethod
    def delete(cls, user, doc_type: str) -> None:
        """
        Remove a document from Supabase Storage.
        Silently succeeds if the file does not exist.
        """
        if doc_type not in cls.FIELD_MAP:
            raise ValueError(f"Unsupported doc_type '{doc_type}'.")

        from apps.candidates.models import CandidateProfile

        profile = CandidateProfile.objects.filter(user=user).first()
        if not profile:
            return

        # Determine the stored path from the existing URL, or reconstruct it
        url_field = cls.FIELD_MAP[doc_type]
        url       = getattr(profile, url_field, None)

        if not url:
            return  # nothing to delete

        # Extract the storage path from the URL
        # Supabase public URLs look like:
        #   https://<project>.supabase.co/storage/v1/object/public/<bucket>/<path>
        bucket_name = cls._bucket()
        marker      = f'/object/public/{bucket_name}/'
        if marker in url:
            storage_path = url.split(marker, 1)[1]
        else:
            # Fallback: reconstruct path (handles edge cases / custom domains)
            storage_path = cls._storage_path(str(user.id), doc_type, f'{doc_type}.bin')

        try:
            cls._get_client().storage.from_(bucket_name).remove([storage_path])
        except Exception as exc:
            # Log but don't raise — a missing file on delete is not an error
            logger.warning(f"Document delete from Supabase storage failed: {exc}")


# Module-level aliases used by views.py ──────────────────────────────────────
def upload_candidate_document(user, doc_type: str, file) -> str:
    return CandidateDocumentService.upload(user, doc_type, file)


def delete_candidate_document(user, doc_type: str) -> None:
    return CandidateDocumentService.delete(user, doc_type)


# ─────────────────────────────────────────────────────────────────────────────
# AI bio generation
# ─────────────────────────────────────────────────────────────────────────────

class InsufficientProfileDataError(ValueError):
    """
    Raised when the candidate profile has too little data to generate a
    meaningful bio.  Views catch this to return a 400 with actionable guidance
    rather than a generic 500.
    """


def generate_professional_bio(profile) -> str:
    """
    Generate a professional summary / bio for a candidate using the
    configured LLM (settings.LLM_MODEL, e.g. "google_genai:gemini-2.5-flash").

    Returns the generated bio string.
    Raises InsufficientProfileDataError when the profile lacks enough content
    (caller should return HTTP 400 with guidance, not 500).
    Raises on LLM failures so the view can return a clean error response.

    The profile should have related skills, experiences, education, etc.
    pre-fetched by the caller for efficiency, but will fall back to lazy
    loading if not.
    """
    import os
    from django.conf import settings

    # Ensure the API key is available to LangChain even in Celery worker processes
    # that may have started before Django settings were fully loaded.
    if settings.GOOGLE_API_KEY and not os.environ.get('GOOGLE_API_KEY'):
        os.environ['GOOGLE_API_KEY'] = settings.GOOGLE_API_KEY

    # ── Build a structured profile summary for the LLM ────────────────────────
    parts = []

    name  = profile.user.get_full_name()
    email = profile.user.email
    # Always include at least the email so new profiles can still get a starter bio.
    identifier = name or email
    if identifier:
        parts.append(f"Name: {identifier}")

    if profile.headline:
        parts.append(f"Headline: {profile.headline}")
    if profile.location:
        parts.append(f"Location: {profile.location}")
    if profile.total_experience_years:
        parts.append(f"Total experience: {profile.total_experience_years} years")

    skills = list(profile.skills.select_related('skill').all()[:15])
    if skills:
        skill_list = ', '.join(s.skill.name for s in skills)
        parts.append(f"Skills: {skill_list}")

    experiences = list(profile.experiences.order_by('-start_date')[:5])
    if experiences:
        exp_lines = [
            f"  • {e.title} at {e.company}"
            + (f" ({e.start_date.year}–{e.end_date.year if e.end_date else 'present'})" if e.start_date else "")
            for e in experiences
        ]
        parts.append("Work experience:\n" + "\n".join(exp_lines))

    education = list(profile.education.order_by('-end_year')[:3])
    if education:
        edu_lines = [
            f"  • {e.degree} in {e.field_of_study} — {e.school}"
            for e in education
        ]
        parts.append("Education:\n" + "\n".join(edu_lines))

    certifications = list(profile.certifications.all()[:5])
    if certifications:
        cert_list = ', '.join(f"{c.name} ({c.issuer})" for c in certifications)
        parts.append(f"Certifications: {cert_list}")

    # Require at least the identifier plus one meaningful piece of information
    # (headline, skills, experience, education) so the LLM has something to work with.
    has_substance = (
        profile.headline
        or skills
        or experiences
        or education
        or certifications
        or profile.total_experience_years
    )
    if not identifier or not has_substance:
        raise InsufficientProfileDataError(
            "Your profile needs at least a headline, a skill, or one work/education "
            "entry before a bio can be generated. Please complete your profile first."
        )

    profile_summary = "\n".join(parts)

    prompt = f"""You are a professional career coach writing a first-person LinkedIn-style
professional summary for a candidate.

CANDIDATE PROFILE:
{profile_summary}

Write a compelling 3-4 sentence professional summary in first person.
- Start with their role/expertise, not with "I am"
- Highlight 2-3 key strengths or achievements
- End with what kind of opportunity they are seeking
- Tone: confident, professional, human — not generic or robotic
- Output ONLY the bio text, no labels, no markdown, no extra commentary."""

    try:
        from langchain.chat_models import init_chat_model
        from langchain_core.messages import HumanMessage

        llm    = init_chat_model(
            settings.LLM_MODEL,
            temperature=0.7,
            google_api_key=settings.GOOGLE_API_KEY or None,
        )
        result = llm.invoke([HumanMessage(content=prompt)])

        bio = result.content.strip() if hasattr(result, 'content') else str(result).strip()
        if not bio:
            raise ValueError("LLM returned empty bio.")
        return bio

    except InsufficientProfileDataError:
        raise  # let the view handle it cleanly
    except Exception as exc:
        logger.error(f"generate_professional_bio failed for profile {profile.id}: {exc}", exc_info=True)
        raise


# ─────────────────────────────────────────────────────────────────────────────
# BackgroundCheckService
# ─────────────────────────────────────────────────────────────────────────────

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

        SIDE-EFFECT WARNING: calls invalidate_*() if data has drifted.
        This is intentional to keep verification state consistent on read,
        but callers should be aware this may trigger a DB write.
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
        2. Prefetch education + experiences to avoid N+1 inside the checks.
        3. Mark overall IN_PROGRESS.
        4. For each sub-check:
           • If already VERIFIED and hash unchanged and not forced → log SKIPPED.
           • Otherwise → run the check, write result, log it.
        5. Sync overall_status; persist.

        Returns the updated CandidateVerification.

        NOTE: does NOT touch Application in any way.  The calling task
        (run_background_check) reads .is_fully_verified on the returned
        object and delegates to ApplicationService if needed.
        """
        from .models import CandidateVerification

        verification, _ = cls.get_or_create(candidate)

        ok, missing = cls.has_sufficient_data(candidate)
        if not ok:
            logger.info(
                f"[BGCheck] Candidate {candidate.id} missing data {missing} — deferred."
            )
            return verification

        # Prefetch related rows once so _run_*_check() methods don't issue
        # extra queries for each education/experience item.
        from .models import CandidateProfile
        profile = (
            CandidateProfile.objects
            .prefetch_related('education', 'experiences')
            .get(user=candidate)
        )

        with transaction.atomic():
            return cls._run_checks_inner(verification, profile, triggered_by, force)

    # ── Atomic inner implementation ───────────────────────────────────────────

    @classmethod
    def _run_checks_inner(cls, verification, profile, triggered_by, force):
        """
        Called only from run_checks() inside a transaction.atomic() block.
        Runs all sub-checks, writes logs, syncs overall_status, returns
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

    # ── Check implementations ─────────────────────────────────────────────────
    # Validate internal profile data.  Swap in a third-party provider
    # (Checkr, Sterling, etc.) by replacing just these two methods.

    @staticmethod
    def _run_education_check(profile) -> tuple[str, str, dict, int]:
        """
        Returns (result, notes, raw_dict, duration_ms).

        Uses the prefetched education queryset (populated by run_checks)
        so no additional DB queries are issued here.
        Avoids a second .count() call by measuring len() on the cached list.
        """
        from .models import VerificationCheckLog
        start  = time.monotonic()
        errors = []

        # profile.education.all() hits the prefetch cache — no extra query
        education_list = list(profile.education.all())
        for edu in education_list:
            if not edu.school or not edu.degree:
                errors.append(f"Incomplete record id={edu.id}")
            if edu.start_year and edu.end_year and edu.end_year < edu.start_year:
                errors.append(f"Invalid year range id={edu.id}")

        ms  = int((time.monotonic() - start) * 1000)
        raw = {
            'checked':     len(education_list),
            'errors':      errors,
            'duration_ms': ms,
        }

        if errors:
            return VerificationCheckLog.Result.FAILED, '; '.join(errors), raw, ms
        return VerificationCheckLog.Result.PASSED, 'All education records verified.', raw, ms

    @staticmethod
    def _run_employment_check(profile) -> tuple[str, str, dict, int]:
        """
        Returns (result, notes, raw_dict, duration_ms).

        Uses the prefetched experiences queryset.
        """
        from .models import VerificationCheckLog
        start  = time.monotonic()
        errors = []

        # profile.experiences.all() hits the prefetch cache — no extra query
        experience_list = list(profile.experiences.all())
        for exp in experience_list:
            if not exp.company or not exp.title:
                errors.append(f"Incomplete record id={exp.id}")
            if not exp.current and exp.end_date and exp.end_date < exp.start_date:
                errors.append(f"Invalid date range id={exp.id}")

        ms  = int((time.monotonic() - start) * 1000)
        raw = {
            'checked':     len(experience_list),
            'errors':      errors,
            'duration_ms': ms,
        }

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
    def _apply_sub_result(
        verification,
        sub: str,
        result: str,
        notes: str,
        data_hash: str,
    ):
        """
        Write result fields for one sub-check.
        Calls .save() on the verification for the sub-check fields only —
        the overall_status save is deferred to _run_checks_inner().
        """
        from .models import CandidateVerification, VerificationCheckLog

        status_map = {
            VerificationCheckLog.Result.PASSED:       CandidateVerification.Status.VERIFIED,
            VerificationCheckLog.Result.FAILED:       CandidateVerification.Status.FAILED,
            VerificationCheckLog.Result.INCONCLUSIVE: CandidateVerification.Status.MANUAL_REVIEW,
        }
        new_status = status_map.get(result)
        if new_status is None:
            return  # SKIPPED — leave sub-check status unchanged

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