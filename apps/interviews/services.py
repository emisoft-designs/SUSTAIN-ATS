"""
apps/interviews/services.py — Interview business logic
"""
import logging
from django.utils import timezone

logger = logging.getLogger('apps.interviews')


class InterviewService:

    @staticmethod
    def initiate_process(application) -> 'InterviewProcess':
        """Create the InterviewProcess for an application and generate initial questions."""
        from .models import InterviewProcess
        from .tasks import generate_interview_questions

        process, created = InterviewProcess.objects.get_or_create(
            application=application,
            defaults={'status': InterviewProcess.ProcessStatus.ACTIVE},
        )
        if created:
            generate_interview_questions.delay(str(process.id))
            logger.info(f"InterviewProcess {process.id} created for application {application.id}")

            # Auto-create the written assessment with a 7-day deadline so the
            # candidate sees it as soon as their application reaches ASSESSMENT.
            from .models import WrittenAssessment
            from django.utils import timezone
            import datetime
            WrittenAssessment.objects.get_or_create(
                process=process,
                defaults={'deadline': timezone.now() + datetime.timedelta(days=7)},
            )

        return process

    @staticmethod
    def select_questions(process, question_ids: list, selected_by) -> int:
        """Human interviewer selects questions from the AI-generated bank."""
        from .models import QuestionBank
        updated = QuestionBank.objects.filter(
            process=process, id__in=question_ids
        ).update(selected=True, selected_by=selected_by)
        logger.info(f"{updated} questions selected for process {process.id} by {selected_by.id}")
        return updated

    @staticmethod
    def create_written_assessment(process, deadline) -> 'WrittenAssessment':
        """Create written assessment phase."""
        from .models import WrittenAssessment
        assessment, _ = WrittenAssessment.objects.get_or_create(
            process=process,
            defaults={'deadline': deadline},
        )
        return assessment

    @staticmethod
    def submit_written_assessment(assessment, answers: list) -> 'WrittenAssessment':
        """Record candidate answers and trigger AI grading."""
        from .models import WrittenAssessmentAnswer, QuestionBank
        from .tasks import grade_written_assessment

        for item in answers:
            WrittenAssessmentAnswer.objects.update_or_create(
                assessment=assessment,
                question_id=item['question_id'],
                defaults={'answer': item['answer']},
            )
        assessment.status = 'submitted'
        assessment.submitted_at = timezone.now()
        assessment.save(update_fields=['status', 'submitted_at'])
        grade_written_assessment.delay(str(assessment.id))
        return assessment

    @staticmethod
    def schedule_live_interview(process, scheduled_at, duration_min=60, meeting_link='', slots=None) -> 'LiveInterview':
        """Schedule a live interview and add availability slots."""
        from .models import LiveInterview, InterviewAvailabilitySlot

        interview = LiveInterview.objects.create(
            process=process,
            scheduled_at=scheduled_at,
            duration_min=duration_min,
            meeting_link=meeting_link,
        )

        if slots:
            InterviewAvailabilitySlot.objects.bulk_create([
                InterviewAvailabilitySlot(
                    interview=interview,
                    start_time=s['start_time'],
                    end_time=s['end_time'],
                )
                for s in slots
            ])

        # Notify candidate
        try:
            from apps.notifications.tasks import notify_interview_scheduled
            notify_interview_scheduled.delay(str(interview.id))
        except Exception as exc:
            logger.warning(f"Notification for interview {interview.id} failed: {exc}")

        logger.info(f"LiveInterview {interview.id} scheduled for process {process.id}")
        return interview

    @staticmethod
    def candidate_select_slot(interview, slot_id, candidate) -> 'InterviewAvailabilitySlot':
        """Candidate selects a preferred interview slot."""
        from .models import InterviewAvailabilitySlot

        # Clear previous selection
        InterviewAvailabilitySlot.objects.filter(interview=interview, selected=True).update(
            selected=False, selected_by=None, selected_at=None
        )
        slot = InterviewAvailabilitySlot.objects.get(id=slot_id, interview=interview)
        slot.selected    = True
        slot.selected_by = candidate
        slot.selected_at = timezone.now()
        slot.save()

        # Update interview scheduled_at to match selection
        interview.scheduled_at = slot.start_time
        interview.save(update_fields=['scheduled_at'])

        logger.info(f"Candidate {candidate.id} selected slot {slot_id} for interview {interview.id}")
        return slot

    @staticmethod
    def record_human_score(interview, score: float, notes: str, by_user) -> 'LiveInterview':
        """Human interviewer submits their score."""
        interview.human_score = score
        interview.human_notes = notes
        interview.save(update_fields=['human_score', 'human_notes', 'updated_at'])
        interview.compute_final_score()

        # Roll up to process
        process = interview.process
        all_live = process.live_interviews.filter(final_score__isnull=False)
        if all_live.exists():
            avg = sum(i.final_score for i in all_live) / all_live.count()
            process.final_score = avg
            process.save(update_fields=['final_score'])

        logger.info(f"Human score {score} recorded for interview {interview.id} by {by_user.id}")
        return interview

    @staticmethod
    def request_reschedule(interview, candidate, reason: str) -> 'InterviewRescheduleRequest':
        """Candidate requests a reschedule."""
        from .models import InterviewRescheduleRequest
        request = InterviewRescheduleRequest.objects.create(
            interview=interview,
            requested_by=candidate,
            reason=reason,
        )
        logger.info(f"Reschedule requested for interview {interview.id} by candidate {candidate.id}")
        return request