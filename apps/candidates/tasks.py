"""
apps/candidates/tasks.py

The Celery task run_background_check is the ONLY place that crosses the
candidates ↔ applications boundary.

Flow
────
1. Resolve candidate and (optional) application from IDs.
2. Call BackgroundCheckService.run_checks() — profile-only, no app awareness.
3. Read the returned verification status.
4. If an application_id was provided AND the check passed:
     → call ApplicationService.on_verification_passed() to handle
       is_cleared propagation and stage advancement.
5. Send a notification to the candidate about the outcome.

No other file in apps/candidates/ imports from apps/applications/.
"""
import logging
from celery import shared_task

from django.contrib.auth import get_user_model

# NOTE: All cross-app imports are intentionally deferred to task function bodies
# to prevent circular imports and AppRegistryNotReady errors at Celery worker startup.

logger = logging.getLogger('apps.candidates')


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def compute_matches_for_candidate(self, candidate_id: str):
    """Compute AI match scores against all active, published jobs."""
    try:
        from django.contrib.auth import get_user_model
        from apps.jobs.models import JobPost
        from apps.matching.tasks import compute_job_match

        candidate = get_user_model().objects.get(id=candidate_id)
        jobs = JobPost.objects.filter(is_active=True, is_published=True).only('id')
        count = 0
        for job in jobs.iterator():
            # iterator() avoids loading all jobs into memory
            compute_job_match.delay(str(candidate.id), str(job.id))
            count += 1
        logger.info(
            f"compute_matches_for_candidate: queued {count} matches "
            f"for candidate {candidate_id}"
        )
    except Exception as exc:
        logger.error(f"compute_matches_for_candidate failed: {exc}", exc_info=True)
        self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=120)
def run_background_check(
    self,
    candidate_id: str,
    application_id: str = None,
    triggered_by: str   = 'system',
    force: bool         = False,
):
    """
    Run the profile-level background check for a candidate, then hand off
    to ApplicationService if an application context was provided.

    Parameters
    ──────────
    candidate_id    UUID of the User (candidate).
    application_id  UUID of the Application that triggered this check.
                    When provided and the check passes, ApplicationService
                    handles is_cleared propagation and stage advancement.
    triggered_by    Audit label stored in VerificationCheckLog.
    force           Re-run ALL sub-checks even if already VERIFIED.
    """
    from django.contrib.auth import get_user_model
    from apps.candidates.services import BackgroundCheckService

    User = get_user_model()

    # ── Resolve candidate ─────────────────────────────────────────────────────
    try:
        candidate = User.objects.get(id=candidate_id)
    except User.DoesNotExist:
        logger.error(f"run_background_check: candidate {candidate_id} not found — aborting.")
        return

    # ── Resolve application (optional) ───────────────────────────────────────
    application = None
    if application_id:
        try:
            from apps.applications.models import Application
            application = Application.objects.select_related('candidate', 'job').get(
                id=application_id
            )
        except Exception as exc:
            logger.warning(
                f"run_background_check: application {application_id} not found: {exc}"
            )

    try:
        # ── Run checks (profile-only; no application awareness) ───────────────
        verification = BackgroundCheckService.run_checks(
            candidate=candidate,
            triggered_by=triggered_by,
            force=force,
        )

        # ── Hand off to ApplicationService if context provided ────────────────
        if application is not None:
            _handle_application_outcome(application, verification, triggered_by)

        # ── Notify candidate ──────────────────────────────────────────────────
        _send_result_notification(candidate_id, verification)

        logger.info(
            f"run_background_check complete: candidate={candidate_id} "
            f"status={verification.overall_status}"
        )

    except Exception as exc:
        logger.error(
            f"run_background_check failed for {candidate_id}: {exc}", exc_info=True
        )
        self.retry(exc=exc)


# ── Cross-app handoff (task-private) ─────────────────────────────────────────

def _handle_application_outcome(application, verification, triggered_by: str):
    """
    After the check completes, ask ApplicationService to handle whatever
    needs to happen on the application side.  This is the ONLY place in
    apps/candidates/ that calls into apps/applications/.
    """
    from apps.applications.services import ApplicationService
    try:
        ApplicationService.on_verification_result(
            application=application,
            verification=verification,
            triggered_by=triggered_by,
        )
    except Exception as exc:
        logger.error(
            f"_handle_application_outcome failed for application {application.id}: {exc}",
            exc_info=True,
        )


# ── Candidate notification (task-private) ────────────────────────────────────

def _send_result_notification(candidate_id: str, verification):
    """Fire a notification to the candidate about the check outcome."""
    try:
        from apps.notifications.tasks import send_notification

        if verification.is_fully_verified:
            send_notification.delay(
                user_id=candidate_id,
                notification_type='stage_advanced',
                title='Background Check Passed',
                message=(
                    'Your education and employment details have been verified successfully.'
                ),
                data={'verification_id': str(verification.id)},
            )

        elif verification.overall_status == 'failed':
            send_notification.delay(
                user_id=candidate_id,
                notification_type='background_check_failed',
                title='Background Check — Action Required',
                message=(
                    'We could not verify some of your profile information. '
                    'Please review and update your education and work experience.'
                ),
                data={
                    'verification_id':   str(verification.id),
                    'education_status':  verification.education_status,
                    'education_notes':   verification.education_notes,
                    'employment_status': verification.employment_status,
                    'employment_notes':  verification.employment_notes,
                },
                priority='high',
            )

        elif verification.overall_status == 'manual_review':
            from apps.notifications.services import NotificationService
            NotificationService.send_to_role(
                role='recruiter',
                notification_type='system_notice',
                title='Background Check — Manual Review Required',
                message='A candidate requires manual verification review.',
                data={
                    'candidate_id':    candidate_id,
                    'verification_id': str(verification.id),
                },
                priority='high',
            )

    except Exception as exc:
        logger.warning(f"_send_result_notification failed for {candidate_id}: {exc}")

