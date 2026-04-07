"""
apps/onboarding/services.py — Post-hire onboarding business logic

OnboardingService is the single entry point for all onboarding operations.
Views delegate here to maintain the semi-detached service architecture.
"""
import logging
from django.utils import timezone
from .models import OnboardingProcess, OnboardingTask

logger = logging.getLogger('apps.onboarding')


class OnboardingService:

    # ── Process management ────────────────────────────────────────────────────

    @staticmethod
    def create_process(application, start_date=None, notes: str = '') -> OnboardingProcess:
        """
        Create an onboarding process for a hired candidate.
        Called automatically when an Application reaches the HIRED stage.
        """
        process, created = OnboardingProcess.objects.get_or_create(
            application=application,
            defaults={
                'status':     OnboardingProcess.Status.NOT_STARTED,
                'start_date': start_date,
                'notes':      notes,
            },
        )
        if created:
            logger.info(
                f"OnboardingProcess created for application {application.id}"
            )
            # Notify the candidate
            try:
                from apps.notifications.tasks import send_notification
                send_notification.delay(
                    user_id=str(application.candidate_id),
                    notification_type='onboarding_started',
                    title='Your Onboarding Has Started',
                    message=(
                        f'Congratulations! Your onboarding process for '
                        f'"{application.job.title}" has been initiated.'
                    ),
                    data={
                        'application_id': str(application.id),
                        'process_id':     str(process.id),
                    },
                    priority='high',
                )
            except Exception as exc:
                logger.warning(f"Onboarding start notification failed: {exc}")

        return process

    @staticmethod
    def update_process_status(process: OnboardingProcess) -> OnboardingProcess:
        """
        Derive process status from task completion and persist.
        Call this whenever a task changes state.
        """
        tasks = process.tasks.all()
        if not tasks.exists():
            return process

        total = tasks.count()
        completed = tasks.filter(status=OnboardingTask.Status.COMPLETED).count()
        blocked = tasks.filter(status=OnboardingTask.Status.BLOCKED).count()

        if completed == total:
            process.status = OnboardingProcess.Status.COMPLETED
        elif blocked > 0 or completed > 0:
            process.status = OnboardingProcess.Status.IN_PROGRESS
        else:
            process.status = OnboardingProcess.Status.NOT_STARTED

        process.save(update_fields=['status', 'updated_at'])

        if process.status == OnboardingProcess.Status.COMPLETED:
            logger.info(f"OnboardingProcess {process.id} fully completed.")
            try:
                from apps.notifications.tasks import send_notification
                send_notification.delay(
                    user_id=str(process.application.candidate_id),
                    notification_type='onboarding_completed',
                    title='Onboarding Complete',
                    message='All onboarding tasks have been completed. Welcome aboard!',
                    data={'process_id': str(process.id)},
                    priority='high',
                )
            except Exception as exc:
                logger.warning(f"Onboarding completion notification failed: {exc}")

        return process

    # ── Task management ───────────────────────────────────────────────────────

    @staticmethod
    def create_task(
        process: OnboardingProcess,
        title: str,
        category: str,
        assigned_to=None,
        priority: int = 0,
        description: str = '',
        due_date=None,
    ) -> OnboardingTask:
        """Create a new task within an onboarding process."""
        task = OnboardingTask.objects.create(
            process=process,
            title=title,
            category=category,
            assigned_to=assigned_to,
            priority=priority,
            description=description,
            due_date=due_date,
        )
        logger.info(
            f"OnboardingTask '{title}' created in process {process.id}"
        )
        # Notify the assigned user if specified
        if assigned_to:
            try:
                from apps.notifications.tasks import send_notification
                send_notification.delay(
                    user_id=str(assigned_to.id),
                    notification_type='task_assigned',
                    title='New Onboarding Task Assigned',
                    message=f'You have been assigned the task: "{title}".',
                    data={
                        'task_id':    str(task.id),
                        'process_id': str(process.id),
                        'due_date':   str(due_date) if due_date else None,
                    },
                    priority='normal',
                )
            except Exception as exc:
                logger.warning(f"Task assignment notification failed: {exc}")

        return task

    @staticmethod
    def complete_task(task: OnboardingTask, completed_by=None) -> OnboardingTask:
        """Mark a task as completed and update the parent process status."""
        task.status       = OnboardingTask.Status.COMPLETED
        task.completed_at = timezone.now()
        task.save(update_fields=['status', 'completed_at'])
        logger.info(
            f"OnboardingTask {task.id} completed"
            + (f" by {completed_by.id}" if completed_by else "")
        )
        # Cascade to parent process
        OnboardingService.update_process_status(task.process)
        return task

    @staticmethod
    def block_task(task: OnboardingTask, reason: str = '') -> OnboardingTask:
        """Mark a task as blocked and update the parent process."""
        task.status = OnboardingTask.Status.BLOCKED
        task.save(update_fields=['status'])
        if reason:
            logger.warning(f"OnboardingTask {task.id} blocked: {reason}")
        OnboardingService.update_process_status(task.process)
        return task
