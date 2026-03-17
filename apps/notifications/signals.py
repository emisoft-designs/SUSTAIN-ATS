"""
server/apps/notifications/signals.py

Auto-fire notifications from model lifecycle events.
All actual delivery is delegated to send_notification.delay()
so signals never block the request cycle.
"""
import logging
from django.db.models.signals import post_save
from django.dispatch import receiver

logger = logging.getLogger('apps.notifications')


def _queue(user_id, notification_type, title, message, data=None, priority='normal', actor_id=None):
    try:
        from apps.notifications.tasks import send_notification
        send_notification.delay(
            user_id=str(user_id),
            notification_type=notification_type,
            title=title,
            message=message,
            data=data or {},
            priority=priority,
            actor_id=str(actor_id) if actor_id else None,
        )
    except Exception as exc:
        logger.warning(f"Notification queue failed: {exc}")


# ── Application signals ────────────────────────────────────────────────────────

@receiver(post_save, sender='applications.Application')
def on_application_created(sender, instance, created, **kwargs):
    if not created:
        return
    # Notify candidate
    _queue(
        user_id=instance.candidate_id,
        notification_type='application_received',
        title='Application Submitted',
        message=f'Your application for "{instance.job.title}" has been received.',
        data={'application_id': str(instance.id), 'job_title': instance.job.title},
    )
    # Notify recruiter
    _queue(
        user_id=instance.job.recruiter_id,
        notification_type='new_application',
        title='New Application Received',
        message=f'{instance.candidate.get_full_name()} applied for "{instance.job.title}".',
        data={'application_id': str(instance.id), 'job_title': instance.job.title},
        actor_id=instance.candidate_id,
    )


@receiver(post_save, sender='applications.ApplicationStageLog')
def on_stage_advanced(sender, instance, created, **kwargs):
    if not created:
        return
    app = instance.application
    _queue(
        user_id=app.candidate_id,
        notification_type='stage_advanced',
        title='Application Update',
        message=f'Your application for "{app.job.title}" has advanced to: {instance.to_stage.replace("_", " ").title()}.',
        data={
            'application_id': str(app.id),
            'from_stage':     instance.from_stage,
            'to_stage':       instance.to_stage,
            'job_title':      app.job.title,
        },
        priority='high' if instance.to_stage in ('offer', 'hired') else 'normal',
    )


@receiver(post_save, sender='applications.RecruiterApproval')
def on_recruiter_decision(sender, instance, created, **kwargs):
    if instance.decision == 'pending':
        return
    app = instance.application
    if instance.decision == 'approved':
        notif_type = 'recruiter_decision'
        title      = 'Application Approved'
        message    = f'Your application for "{app.job.title}" has been approved by the recruiter.'
        priority   = 'high'
    else:
        notif_type = 'application_rejected'
        title      = 'Application Update'
        message    = f'Your application for "{app.job.title}" has been reviewed.'
        priority   = 'normal'

    _queue(
        user_id=app.candidate_id,
        notification_type=notif_type,
        title=title,
        message=message,
        data={'application_id': str(app.id)},
        priority=priority,
    )


# ── Interview signals ──────────────────────────────────────────────────────────

@receiver(post_save, sender='interviews.LiveInterview')
def on_interview_scheduled(sender, instance, created, **kwargs):
    if not created:
        return
    app = instance.process.application
    _queue(
        user_id=app.candidate_id,
        notification_type='interview_scheduled',
        title='Interview Scheduled',
        message=f'A live interview has been scheduled for your application to "{app.job.title}".',
        data={
            'interview_id': str(instance.id),
            'scheduled_at': str(instance.scheduled_at),
            'meeting_link': instance.meeting_link,
        },
        priority='high',
    )


@receiver(post_save, sender='interviews.InterviewAvailabilitySlot')
def on_slot_selected(sender, instance, **kwargs):
    if not instance.selected:
        return
    interview = instance.interview
    app       = interview.process.application
    # Notify recruiter
    _queue(
        user_id=app.job.recruiter_id,
        notification_type='slot_selected',
        title='Candidate Selected Interview Slot',
        message=f'{app.candidate.get_full_name()} selected a slot for the interview.',
        data={
            'interview_id': str(interview.id),
            'slot_start':   str(instance.start_time),
        },
        actor_id=app.candidate_id,
    )


@receiver(post_save, sender='interviews.InterviewRescheduleRequest')
def on_reschedule_request(sender, instance, created, **kwargs):
    if not created:
        return
    interview = instance.interview
    app       = interview.process.application
    _queue(
        user_id=app.job.recruiter_id,
        notification_type='reschedule_requested',
        title='Reschedule Request',
        message=f'{app.candidate.get_full_name()} requested to reschedule the interview.',
        data={'interview_id': str(interview.id), 'reason': instance.reason},
        actor_id=instance.requested_by_id,
    )


# ── Chat signals ───────────────────────────────────────────────────────────────

@receiver(post_save, sender='chats.ChatMessage')
def on_chat_message(sender, instance, created, **kwargs):
    if not created:
        return
    room = instance.room
    recipient = room.recruiter if instance.sender == room.candidate else room.candidate
    _queue(
        user_id=recipient.id,
        notification_type='new_chat_message',
        title='New Message',
        message=f'{instance.sender.get_full_name()}: {instance.content[:100]}',
        data={
            'room_id':    str(room.id),
            'message_id': str(instance.id),
            'sender':     instance.sender.get_full_name(),
        },
        actor_id=instance.sender_id,
    )


# ── Onboarding signals ────────────────────────────────────────────────────────

@receiver(post_save, sender='onboarding.OnboardingProcess')
def on_onboarding_created(sender, instance, created, **kwargs):
    if not created:
        return
    _queue(
        user_id=instance.application.candidate_id,
        notification_type='onboarding_initiated',
        title='Onboarding Started',
        message='Congratulations! Your onboarding process has been initiated.',
        data={'onboarding_id': str(instance.id)},
        priority='high',
    )


@receiver(post_save, sender='onboarding.OnboardingTask')
def on_onboarding_task_assigned(sender, instance, created, **kwargs):
    if not created or not instance.assigned_to:
        return
    _queue(
        user_id=instance.assigned_to_id,
        notification_type='onboarding_task_assigned',
        title='New Onboarding Task',
        message=f'You have been assigned the task: "{instance.title}".',
        data={'task_id': str(instance.id), 'category': instance.category},
    )


# ── Matching signals ──────────────────────────────────────────────────────────

@receiver(post_save, sender='matching.JobMatchScore')
def on_match_computed(sender, instance, created, **kwargs):
    # Only notify on first creation of a strong/good match — avoid spam on every re-compute
    if not created:
        return
    if not instance.computed:
        return
    # Only notify when LLM has reviewed and confirmed a positive recommendation
    if instance.recommendation not in ('strong_match', 'match'):
        return
    _queue(
        user_id=instance.candidate_id,
        notification_type='new_job_match',
        title='New Job Match',
        message=f'You have a {instance.recommendation.replace("_", " ")} for "{instance.job.title}".',
        data={
            'match_id':       str(instance.id),
            'job_id':         str(instance.job_id),
            'job_title':      instance.job.title,
            'ranking_score':  instance.ranking_score,
            'recommendation': instance.recommendation,
        },
    )