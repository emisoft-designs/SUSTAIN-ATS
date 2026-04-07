"""
apps/applications/services.py — Application pipeline business logic
"""
import logging
from django.utils import timezone
from core.exceptions import InvalidStageTransitionError
from .models import Application, ApplicationStageLog, RecruiterApproval

logger = logging.getLogger('apps.applications')

# Stages that require a valid CandidateVerification before entering them.
# Value is the granularity of check required at that stage.
_GATED_STAGES = {
    Application.Stage.SCREENING:  'education',   # education sub-check must pass
    Application.Stage.BACKGROUND: 'both',        # full verification must pass
}


class ApplicationService:

    # ── Create ────────────────────────────────────────────────────────────────

    @staticmethod
    def create_application(candidate, job, resume_url='', cover_letter='') -> Application:
        """Create a new application and trigger matching."""
        application, created = Application.objects.get_or_create(
            candidate=candidate,
            job=job,
            defaults={
                'resume_url':   resume_url,
                'cover_letter': cover_letter,
            },
        )
        if not created:
            raise ValueError('You have already applied for this position.')

        job.applications_count = job.applications.count()
        job.save(update_fields=['applications_count'])

        try:
            from apps.analytics.services import AuditService
            AuditService.log(
                actor=candidate,
                action='application.created',
                category='application',
                resource_type='Application',
                resource_id=application.id,
                details={'job_id': str(job.id), 'job_title': job.title},
            )
        except Exception:
            pass

        return application

    # ── Stage advancement ─────────────────────────────────────────────────────

    @classmethod
    def advance_stage(
        cls,
        application: Application,
        next_stage: str,
        changed_by,
        notes: str = '',
    ) -> Application:
        """
        Advance an application to the next pipeline stage.

        Gate logic for SCREENING and BACKGROUND
        ─────────────────────────────────────────
        1. If the candidate already has is_cleared=True on any application
           (including this one) → skip the gate entirely (reuse path).

        2. If the candidate's CandidateVerification.is_fully_verified() AND
           the profile hashes haven't changed → mark is_cleared, skip gate.

        3. If the candidate is missing required profile data → block with a
           clear error message; notify the candidate to complete their profile.

        4. Otherwise → queue the Celery task run_background_check; return the
           application at its CURRENT stage (unchanged). The task will call
           _do_advance() when the check passes.

        All other stages advance immediately without any gate.

        Returns the (possibly unchanged) Application instance.
        Raises InvalidStageTransitionError for invalid transitions.
        """
        if not application.can_advance_to(next_stage):
            raise InvalidStageTransitionError(
                f"Cannot move from '{application.stage}' to '{next_stage}'."
            )

        if next_stage in _GATED_STAGES:
            gate = cls._evaluate_gate(application, next_stage, changed_by, notes)
            if gate == 'QUEUED':
                return application     # stage unchanged; task will advance later
            if gate == 'BLOCKED':
                raise InvalidStageTransitionError(
                    'Background check cannot proceed: the candidate must first '
                    'complete their education and work experience profile.'
                )
            # gate == 'CLEAR' — fall through to _do_advance

        return cls._do_advance(application, next_stage, changed_by, notes)

    # ── Recruiter decision ────────────────────────────────────────────────────

    @staticmethod
    def record_recruiter_decision(
        application: Application,
        recruiter,
        decision: str,
        notes: str = '',
    ) -> RecruiterApproval:
        """Record a recruiter's approval/rejection of a recommended candidate."""
        approval, _ = RecruiterApproval.objects.update_or_create(
            application=application,
            defaults={
                'recruiter':  recruiter,
                'decision':   decision,
                'notes':      notes,
                'decided_at': timezone.now(),
            },
        )

        if decision:
            application.recruiter_approved = (decision == RecruiterApproval.Decision.APPROVED)
            application.recruiter_notes    = notes
            application.approved_by        = recruiter
            application.approved_at        = timezone.now()
            application.save(update_fields=[
                'recruiter_approved', 'recruiter_notes',
                'approved_by', 'approved_at', 'updated_at',
            ])

            if application.recruiter_approved:
                ApplicationService.advance_stage(
                    application,
                    Application.Stage.HIRED
                    if application.stage == Application.Stage.OFFER
                    else application.stage,
                    recruiter,
                    notes=f'Recruiter approved: {notes}',
                )
            else:
                ApplicationService.advance_stage(
                    application, Application.Stage.REJECTED, recruiter, notes=notes,
                )

            logger.info(
                f"Recruiter {recruiter.id} decision={decision} "
                f"on application {application.id}"
            )

        return approval

    # ── Verification result callback (called by candidates/tasks.py only) ────

    @classmethod
    def on_verification_result(cls, application, verification, triggered_by: str = 'system'):
        """
        Called by run_background_check task after BackgroundCheckService.run_checks()
        returns.  This is the ONLY entry-point for post-check application logic.

        Responsibilities
        ────────────────
        • If verified: set is_cleared on this application and propagate to other
          PENDING applications by the same candidate, then advance the stage.
        • If failed / manual_review: leave the application at its current stage;
          the candidate notification is already handled by the task.
        """
        if not verification.is_fully_verified:
            logger.info(
                f"[AppService] on_verification_result: application {application.id} "
                f"NOT advancing — verification status={verification.overall_status}"
            )
            return

        # ── Mark is_cleared on this application ───────────────────────────────
        if not application.is_cleared:
            application.is_cleared = True
            application.save(update_fields=['is_cleared', 'updated_at'])

        # ── Propagate to other applications by the same candidate ─────────────
        from .models import Application as App
        App.objects.filter(
            candidate=application.candidate,
            is_cleared=False,
            stage__in=[App.Stage.APPLIED, App.Stage.SCREENING, App.Stage.BACKGROUND],
        ).exclude(id=application.id).update(is_cleared=True)

        # ── Advance this application's stage ──────────────────────────────────
        advance_map = {
            App.Stage.SCREENING:  App.Stage.BACKGROUND,
            App.Stage.BACKGROUND: App.Stage.ASSESSMENT,
        }
        next_stage = advance_map.get(application.stage)
        if not next_stage:
            logger.info(
                f"[AppService] on_verification_result: application {application.id} "
                f"at stage '{application.stage}' — no automatic advance defined."
            )
            return

        try:
            from django.contrib.auth import get_user_model
            system_user = (
                get_user_model().objects.filter(role='super_admin').first()
            )
            cls._do_advance(
                application=application,
                next_stage=next_stage,
                changed_by=system_user,
                notes=(
                    f'Auto-advanced: background check passed '
                    f'(triggered_by={triggered_by}).'
                ),
            )
            logger.info(
                f"[AppService] on_verification_result: application {application.id} "
                f"advanced {application.stage} → {next_stage}"
            )
        except Exception as exc:
            logger.error(
                f"[AppService] on_verification_result: advance failed for "
                f"application {application.id}: {exc}",
                exc_info=True,
            )

    @classmethod
    def _evaluate_gate(
        cls, application: Application, next_stage: str, changed_by, notes: str,
    ) -> str:
        """
        Returns
        ───────
        'CLEAR'   — proceed immediately
        'QUEUED'  — async check dispatched; do not advance yet
        'BLOCKED' — candidate missing required data; raise an error
        """
        from apps.candidates.services import BackgroundCheckService

        candidate = application.candidate

        # ── 1. Already cleared on THIS application ────────────────────────────
        if application.is_cleared:
            logger.info(
                f"[Gate] App {application.id}: is_cleared=True — gate bypassed."
            )
            return 'CLEAR'

        # ── 2. Already cleared on ANOTHER application by the same candidate ───
        cleared_elsewhere = (
            Application.objects
            .filter(candidate=candidate, is_cleared=True)
            .exclude(id=application.id)
            .exists()
        )
        if cleared_elsewhere:
            application.is_cleared = True
            application.save(update_fields=['is_cleared', 'updated_at'])
            logger.info(
                f"[Gate] App {application.id}: inherited is_cleared from previous "
                f"application — gate bypassed."
            )
            return 'CLEAR'

        # ── 3. Sufficient profile data? ───────────────────────────────────────
        data_ok, missing = BackgroundCheckService.has_sufficient_data(candidate)
        if not data_ok:
            logger.info(
                f"[Gate] App {application.id}: missing profile data {missing} — blocked."
            )
            cls._notify_missing_data(application, missing)
            return 'BLOCKED'

        # ── 4. Verification already current? ─────────────────────────────────
        if BackgroundCheckService.is_verified(candidate):
            application.is_cleared = True
            application.save(update_fields=['is_cleared', 'updated_at'])
            logger.info(
                f"[Gate] App {application.id}: CandidateVerification is current — "
                f"is_cleared set, gate bypassed."
            )
            return 'CLEAR'

        # ── 5. Queue async check ──────────────────────────────────────────────
        logger.info(
            f"[Gate] App {application.id}: queuing background check task."
        )
        from apps.candidates.tasks import run_background_check
        run_background_check.delay(
            candidate_id=str(candidate.id),
            application_id=str(application.id),
            triggered_by='application_gate',
            force=False,
        )
        cls._notify_check_in_progress(application)
        return 'QUEUED'

    # ── Low-level stage write ─────────────────────────────────────────────────

    @classmethod
    def _do_advance(
        cls,
        application: Application,
        next_stage: str,
        changed_by,
        notes: str,
    ) -> Application:
        """Write the stage change, create the audit log entry, fire notifications."""
        previous        = application.stage
        application.stage = next_stage

        if next_stage == Application.Stage.HIRED:
            application.status     = Application.Status.ACCEPTED
            application.is_cleared = True
        elif next_stage == Application.Stage.REJECTED:
            application.status = Application.Status.REJECTED

        application.save(update_fields=['stage', 'status', 'is_cleared', 'updated_at'])

        ApplicationStageLog.objects.create(
            application=application,
            from_stage=previous,
            to_stage=next_stage,
            changed_by=changed_by,
            notes=notes,
        )

        logger.info(
            f"Application {application.id}: {previous} → {next_stage} "
            f"by {getattr(changed_by, 'id', 'system')}"
        )

        cls._notify_stage_change(application, previous, next_stage)

        # Auto-initiate interview process when reaching the assessment stage
        if next_stage == Application.Stage.ASSESSMENT:
            try:
                from apps.interviews.services import InterviewService
                InterviewService.initiate_process(application)
            except Exception as exc:
                logger.warning(
                    f"Auto-initiate interview process failed for application "
                    f"{application.id}: {exc}"
                )

        return application

    # ── Notification helpers ──────────────────────────────────────────────────

    @staticmethod
    def _notify_stage_change(application, previous, next_stage):
        try:
            from apps.notifications.tasks import send_notification
            _MESSAGES = {
                'screening':   ('Application Under Review',        'Your CV is being reviewed.'),
                'background':  ('Background Check In Progress',    'We are verifying your profile details.'),
                'assessment':  ('Assessment Stage',                'Please complete your written assessment.'),
                'video_intro': ('Video Introduction Required',     'Please submit your self-introduction video.'),
                'interview':   ('Interview Stage',                 'You have been selected for a live interview.'),
                'offer':       ('Offer Extended',                  'Congratulations! An offer has been extended to you.'),
                'hired':       ("You're Hired!",                   'Welcome aboard! Your onboarding will begin shortly.'),
                'rejected':    ('Application Update',              'Thank you for your interest. We will keep your profile on file.'),
            }
            if next_stage in _MESSAGES:
                title, message = _MESSAGES[next_stage]
                priority = 'high' if next_stage in ('offer', 'hired', 'rejected') else 'normal'
                send_notification.delay(
                    user_id=str(application.candidate_id),
                    notification_type='stage_advanced',
                    title=title,
                    message=f'{message} (Role: {application.job.title})',
                    data={
                        'application_id': str(application.id),
                        'stage':          next_stage,
                        'job_title':      application.job.title,
                    },
                    priority=priority,
                )
        except Exception as exc:
            logger.warning(f"Stage notification failed: {exc}")

    @staticmethod
    def _notify_missing_data(application, missing: list):
        try:
            from apps.notifications.tasks import send_notification
            fields = ', '.join(m.replace('_', ' ') for m in missing)
            send_notification.delay(
                user_id=str(application.candidate_id),
                notification_type='stage_advanced',
                title='Profile Incomplete — Action Required',
                message=(
                    f'To proceed with your application for "{application.job.title}", '
                    f'please complete the following sections: {fields}.'
                ),
                data={
                    'application_id': str(application.id),
                    'missing_fields': missing,
                },
                priority='high',
            )
        except Exception as exc:
            logger.warning(f"Missing-data notification failed: {exc}")

    @staticmethod
    def _notify_check_in_progress(application):
        try:
            from apps.notifications.tasks import send_notification
            send_notification.delay(
                user_id=str(application.candidate_id),
                notification_type='stage_advanced',
                title='Background Check Started',
                message=(
                    f'We are verifying your profile details for your application '
                    f'to "{application.job.title}". This usually takes a few minutes.'
                ),
                data={'application_id': str(application.id)},
            )
        except Exception as exc:
            logger.warning(f"Check-in-progress notification failed: {exc}")