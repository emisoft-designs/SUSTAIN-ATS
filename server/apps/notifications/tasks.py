"""
server/apps/notifications/tasks.py

Celery tasks for notification delivery.
All notification sends throughout the codebase go through send_notification.delay().
"""
import logging
from celery import shared_task
from django.utils import timezone

logger = logging.getLogger('apps.notifications')


@shared_task(bind=True, max_retries=3, default_retry_delay=10)
def send_notification(
    self,
    user_id: str,
    notification_type: str,
    title: str,
    message: str,
    data: dict = None,
    priority: str = 'normal',
    actor_id: str = None,
):
    """
    Primary task: create and dispatch a notification.
    Called from everywhere in the codebase.
    """
    try:
        from .services import NotificationService
        NotificationService.send(
            user_id=user_id,
            notification_type=notification_type,
            title=title,
            message=message,
            data=data,
            priority=priority,
            actor_id=actor_id,
        )
    except Exception as exc:
        logger.error(f"send_notification task failed for {user_id}: {exc}", exc_info=True)
        self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=30)
def deliver_notification_email(self, notification_id: str):
    """Send an email for a persisted Notification record."""
    from .models import Notification, NotificationTemplate
    from django.core.mail import EmailMultiAlternatives

    try:
        notif = Notification.objects.select_related('recipient').get(id=notification_id)

        # Try to get an email template
        try:
            tmpl = NotificationTemplate.objects.get(
                notification_type=notif.notification_type, is_active=True
            )
            subject   = tmpl.email_subject or notif.title
            body_html = tmpl.email_body_html or f"<p>{notif.message}</p>"
        except NotificationTemplate.DoesNotExist:
            subject   = notif.title
            body_html = f"<p>{notif.message}</p>"

        if not subject:
            subject = notif.title

        msg = EmailMultiAlternatives(
            subject=subject,
            body=notif.message,
            to=[notif.recipient.email],
        )
        msg.attach_alternative(body_html, 'text/html')
        msg.send(fail_silently=False)

        notif.sent_via_email = True
        notif.save(update_fields=['sent_via_email'])
        logger.info(f"Notification email {notification_id} delivered.")

    except Notification.DoesNotExist:
        logger.error(f"Notification {notification_id} not found for email delivery.")
    except Exception as exc:
        logger.error(f"Notification email delivery failed: {exc}", exc_info=True)
        self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=30)
def deliver_push_notification(self, notification_id: str):
    """Send a Web Push notification to all active subscriptions of the user."""
    from .models import Notification, PushSubscription

    try:
        notif = Notification.objects.select_related('recipient').get(id=notification_id)
        subs  = PushSubscription.objects.filter(
            user=notif.recipient, is_active=True
        )

        if not subs.exists():
            return

        try:
            from pywebpush import webpush, WebPushException
            from django.conf import settings
            import json

            vapid_private = getattr(settings, 'VAPID_PRIVATE_KEY', None)
            vapid_claims  = getattr(settings, 'VAPID_CLAIMS', {})

            if not vapid_private:
                logger.debug("VAPID keys not configured — skipping push.")
                return

            payload = json.dumps({
                'title':   notif.title,
                'message': notif.message,
                'type':    notif.notification_type,
                'data':    notif.data,
            })

            for sub in subs:
                try:
                    webpush(
                        subscription_info={
                            'endpoint': sub.endpoint,
                            'keys': {'p256dh': sub.p256dh, 'auth': sub.auth},
                        },
                        data=payload,
                        vapid_private_key=vapid_private,
                        vapid_claims=vapid_claims,
                    )
                    sub.last_used = timezone.now()
                    sub.save(update_fields=['last_used'])
                except WebPushException as exc:
                    if '410' in str(exc) or '404' in str(exc):
                        # Subscription expired — deactivate
                        sub.is_active = False
                        sub.save(update_fields=['is_active'])
                    else:
                        logger.warning(f"Push failed for sub {sub.id}: {exc}")

            notif.sent_via_push = True
            notif.save(update_fields=['sent_via_push'])
            logger.info(f"Push notification {notification_id} dispatched.")

        except ImportError:
            logger.debug("pywebpush not installed — skipping push delivery.")

    except Notification.DoesNotExist:
        logger.error(f"Notification {notification_id} not found for push delivery.")
    except Exception as exc:
        logger.error(f"Push delivery failed: {exc}", exc_info=True)
        self.retry(exc=exc)


@shared_task(bind=True)
def send_interview_reminder(self, interview_id: str):
    """Send interview reminder notifications — called by Celery beat 1h before."""
    try:
        from apps.interviews.models import LiveInterview
        interview = LiveInterview.objects.select_related(
            'process__application__candidate',
            'process__application__job__recruiter',
        ).get(id=interview_id)

        candidate = interview.process.application.candidate
        recruiter = interview.process.application.job.recruiter

        send_notification.delay(
            user_id=str(candidate.id),
            notification_type='interview_reminder',
            title='Interview Reminder',
            message=f'Your interview is scheduled at {interview.scheduled_at.strftime("%H:%M %Z")}.',
            data={'interview_id': str(interview.id), 'meeting_link': interview.meeting_link},
            priority='high',
        )
        send_notification.delay(
            user_id=str(recruiter.id),
            notification_type='interview_reminder',
            title='Interview Reminder',
            message=f'Interview with {candidate.get_full_name()} at {interview.scheduled_at.strftime("%H:%M %Z")}.',
            data={'interview_id': str(interview.id)},
            priority='high',
        )
    except Exception as exc:
        logger.error(f"Interview reminder failed for {interview_id}: {exc}", exc_info=True)


@shared_task(bind=True)
def send_assessment_due_reminder(self, assessment_id: str):
    """Remind candidate about upcoming assessment deadline."""
    try:
        from apps.interviews.models import WrittenAssessment
        assessment = WrittenAssessment.objects.select_related(
            'process__application__candidate'
        ).get(id=assessment_id)

        candidate = assessment.process.application.candidate
        send_notification.delay(
            user_id=str(candidate.id),
            notification_type='assessment_due',
            title='Assessment Deadline Approaching',
            message=f'Your written assessment is due by {assessment.deadline.strftime("%d %b %Y %H:%M")}.',
            data={'assessment_id': str(assessment.id)},
            priority='high',
        )
    except Exception as exc:
        logger.error(f"Assessment reminder failed for {assessment_id}: {exc}", exc_info=True)


@shared_task
def schedule_upcoming_interview_reminders():
    """
    Celery beat task — runs every 15 minutes.
    Schedules reminders for interviews happening in the next 60 minutes.
    """
    from django.utils import timezone as tz
    from apps.interviews.models import LiveInterview

    now       = tz.now()
    one_hour  = now + tz.timedelta(hours=1)
    quarter   = now + tz.timedelta(minutes=15)

    interviews = LiveInterview.objects.filter(
        scheduled_at__gte=quarter,
        scheduled_at__lte=one_hour,
        status=LiveInterview.Status.SCHEDULED,
    )
    for interview in interviews:
        send_interview_reminder.delay(str(interview.id))

@shared_task
def notify_stage_change(application_id: str, from_stage: str, to_stage: str):
    """Notify candidate their application stage has changed."""
    try:
        from apps.applications.models import Application
        from apps.notifications.tasks import send_notification

        application = Application.objects.select_related('candidate', 'job').get(id=application_id)
        candidate   = application.candidate
        stage_messages = {
            'screening':   ('Application Under Review', 'Your CV is being reviewed.'),
            'assessment':  ('Assessment Ready', 'Please complete your written assessment.'),
            'video_intro': ('Video Introduction Required', 'Please submit your self-introduction video.'),
            'interview':   ('Interview Stage', 'You have been selected for a live interview.'),
            'offer':       ('Offer Extended', 'Congratulations! An offer has been extended to you.'),
            'hired':       ('You\'re Hired!', 'Welcome aboard! Your onboarding process will begin shortly.'),
            'rejected':    ('Application Update', 'Thank you for your interest. We will keep your profile on file.'),
        }
        
        if to_stage in stage_messages:
            title, message = stage_messages[to_stage]
            priority = 'high' if to_stage in ('offer', 'hired', 'rejected') else 'normal'
            send_notification.delay(
                user_id=str(application.candidate_id),
                notification_type=f'stage_advanced',
                title=title,
                message=f"You have progressed from {from_stage} to {to_stage} \n\n{message} (Job: {application.job.title})",
                data={
                    'application_id': str(application.id),
                    'stage':          to_stage,
                    'job_title':      application.job.title,
                },
                priority=priority,
            ) 
        logger.info(
            f"[Notify] Stage change: {candidate.email} | "
            f"{application.job.title}: {from_stage} → {to_stage}"
        )
    except Exception as exc:
        logger.error(f"notify_stage_change failed for {application_id}: {exc}", exc_info=True)


@shared_task
def notify_interview_scheduled(interview_id: str):
    """Notify candidate that a live interview has been scheduled."""
    try:
        from apps.interviews.models import LiveInterview
        interview   = LiveInterview.objects.select_related(
            'process__application__candidate', 'process__application__job'
        ).get(id=interview_id)
        candidate   = interview.process.application.candidate

        logger.info(
            f"[Notify] Interview scheduled: {candidate.email} | "
            f"at {interview.scheduled_at}"
        )
    except Exception as exc:
        logger.error(f"notify_interview_scheduled failed for {interview_id}: {exc}", exc_info=True)


@shared_task
def notify_onboarding_started(process_id: str):
    """Notify candidate and recruiter that onboarding has begun."""
    try:
        from apps.onboarding.models import OnboardingProcess
        process   = OnboardingProcess.objects.select_related(
            'application__candidate', 'application__job__recruiter'
        ).get(id=process_id)
        
        application = process.application
        candidate = application.candidate
        recruiter = application.job.recruiter

        logger.info(
            f"[Notify] Onboarding started: {candidate.email} | "
            f"Recruiter: {recruiter.email}"
        )

        # Notify candidate
        from apps.notifications.tasks import send_notification
        send_notification.delay(
            user_id=str(candidate.id),
            notification_type='onboarding_initiated',
            title='Onboarding Started',
            message=f'Congratulations! Your onboarding process for "{application.job.title}" has begun.',
            data={'onboarding_id': str(process.id), 'job_title': application.job.title},
            priority='high',
        )

        # Notify recruiter
        send_notification.delay(
            user_id=str(recruiter.id),
            notification_type='onboarding_initiated',
            title='Candidate Onboarding Started',
            message=f'Onboarding initiated for {candidate.get_full_name()}.',
            data={'onboarding_id': str(process.id)},
        )

        logger.info(f"Onboarding initiated for application {application.id}: process {process.id}")


    except Exception as exc:
        logger.error(f"notify_onboarding_started failed for {process_id}: {exc}", exc_info=True)