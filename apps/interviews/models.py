"""
server/apps/interviews/models.py — Full interview pipeline:
  Written assessment → Self-intro video → Live interview
"""
import uuid
from django.db import models
from django.contrib.auth import get_user_model

from core.models import BaseModel

User = get_user_model()


class InterviewProcess(BaseModel):
    """
    Master record linking an application to its interview process.
    """
    class ProcessStatus(models.TextChoices):
        PENDING    = 'pending',    'Pending'
        ACTIVE     = 'active',     'Active'
        COMPLETED  = 'completed',  'Completed'
        CANCELLED  = 'cancelled',  'Cancelled'

    application = models.OneToOneField(
        'applications.Application', on_delete=models.CASCADE, related_name='interview_process'
    )
    status      = models.CharField(max_length=20, choices=ProcessStatus.choices, default=ProcessStatus.PENDING)

    # Final aggregated scores
    ai_score        = models.FloatField(default=0)
    human_score     = models.FloatField(default=0)
    # Human weight slightly higher to reduce AI bias
    final_score     = models.FloatField(default=0)   # 0.45*ai + 0.55*human

    class Meta:
        db_table = 'interview_processes'

    def compute_final_score(self):
        self.final_score = round(0.45 * self.ai_score + 0.55 * self.human_score, 2)
        self.save(update_fields=['final_score', 'updated_at'])
        return self.final_score


class QuestionBank(BaseModel):
    """AI-generated question bank for an interview process."""
    class QuestionType(models.TextChoices):
        WRITTEN  = 'written',  'Written Assessment'
        VERBAL   = 'verbal',   'Live Interview'
        BOTH     = 'both',     'Both'

    process         = models.ForeignKey(InterviewProcess, on_delete=models.CASCADE, related_name='question_bank')
    question        = models.TextField()
    question_type   = models.CharField(max_length=20, choices=QuestionType.choices)
    ai_generated    = models.BooleanField(default=True)
    selected        = models.BooleanField(default=False)   # Human interviewer selects which to use
    selected_by     = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    order           = models.PositiveIntegerField(default=0)

    class Meta:
        db_table = 'interview_question_bank'
        ordering = ['order', 'created_at']


class WrittenAssessment(BaseModel):
    """Candidate's written assessment phase."""
    class Status(models.TextChoices):
        PENDING     = 'pending',    'Pending'
        IN_PROGRESS = 'in_progress', 'In Progress'
        SUBMITTED   = 'submitted',  'Submitted'
        GRADED      = 'graded',     'Graded'

    process         = models.OneToOneField(InterviewProcess, on_delete=models.CASCADE, related_name='written_assessment')
    status          = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    deadline        = models.DateTimeField()
    submitted_at    = models.DateTimeField(null=True, blank=True)

    # AI grading
    ai_score        = models.FloatField(null=True, blank=True)
    ai_feedback     = models.JSONField(default=dict, blank=True)

    class Meta:
        db_table = 'interview_written_assessments'


class WrittenAssessmentAnswer(models.Model):
    """Individual answers to written assessment questions."""
    id         = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    assessment = models.ForeignKey(WrittenAssessment, on_delete=models.CASCADE, related_name='answers')
    question   = models.ForeignKey(QuestionBank, on_delete=models.CASCADE)
    answer     = models.TextField()
    ai_score   = models.FloatField(null=True, blank=True)
    ai_comment = models.TextField(blank=True)
    submitted_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'interview_written_answers'


class LiveInterview(BaseModel):
    """Scheduled live interview session."""
    class Status(models.TextChoices):
        SCHEDULED   = 'scheduled',   'Scheduled'
        IN_PROGRESS = 'in_progress', 'In Progress'
        COMPLETED   = 'completed',   'Completed'
        CANCELLED   = 'cancelled',   'Cancelled'
        RESCHEDULED = 'rescheduled', 'Rescheduled'

    process         = models.ForeignKey(InterviewProcess, on_delete=models.CASCADE, related_name='live_interviews')
    status          = models.CharField(max_length=20, choices=Status.choices, default=Status.SCHEDULED)
    scheduled_at    = models.DateTimeField()
    duration_min    = models.PositiveIntegerField(default=60)
    meeting_link    = models.URLField(blank=True)
    location        = models.CharField(max_length=255, blank=True)  # 'online' or physical address

    # Scoring
    ai_score        = models.FloatField(null=True, blank=True)
    ai_notes        = models.TextField(blank=True)
    ai_metrics      = models.JSONField(default=dict, blank=True)   # confidence, clarity, relevance, etc.
    human_score     = models.FloatField(null=True, blank=True)
    human_notes     = models.TextField(blank=True)
    final_score     = models.FloatField(null=True, blank=True)

    class Meta:
        db_table = 'interview_live_sessions'
        ordering = ['-scheduled_at']

    def compute_final_score(self):
        if self.ai_score is not None and self.human_score is not None:
            self.final_score = round(0.45 * self.ai_score + 0.55 * self.human_score, 2)
            self.save(update_fields=['final_score', 'updated_at'])
        return self.final_score


class InterviewAvailabilitySlot(BaseModel):
    """
    Date/time slots proposed by the interview team.
    Candidates select from these slots.
    """
    interview    = models.ForeignKey(LiveInterview, on_delete=models.CASCADE, related_name='availability_slots')
    start_time   = models.DateTimeField()
    end_time     = models.DateTimeField()
    selected     = models.BooleanField(default=False)
    selected_by  = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    selected_at  = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = 'interview_availability_slots'
        ordering = ['start_time']


class InterviewPanelist(BaseModel):
    """Human interviewers assigned to a live interview."""
    interview = models.ForeignKey(LiveInterview, on_delete=models.CASCADE, related_name='panelists')
    user      = models.ForeignKey(User, on_delete=models.CASCADE)
    role      = models.CharField(max_length=50, default='interviewer')  # 'lead', 'interviewer', 'observer'
    joined_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table        = 'interview_panelists'
        unique_together = ('interview', 'user')


class InterviewRescheduleRequest(BaseModel):
    """Candidate requests to reschedule a live interview."""
    class Status(models.TextChoices):
        PENDING  = 'pending',  'Pending'
        APPROVED = 'approved', 'Approved'
        REJECTED = 'rejected', 'Rejected'

    interview   = models.ForeignKey(LiveInterview, on_delete=models.CASCADE, related_name='reschedule_requests')
    requested_by = models.ForeignKey(User, on_delete=models.CASCADE)
    reason      = models.TextField()
    status      = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    reviewed_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='reviewed_reschedules')
    
    class Meta:
        db_table = 'interview_reschedule_requests'


class InterviewerProfile(BaseModel):
    """Extended profile for users with the interviewer role."""

    class ExpertiseArea(models.TextChoices):
        TECHNICAL   = 'technical',   'Technical'
        BEHAVIORAL  = 'behavioral',  'Behavioral'
        CULTURAL    = 'cultural',    'Cultural Fit'
        DOMAIN      = 'domain',      'Domain Expert'
        LEADERSHIP  = 'leadership',  'Leadership'
        GENERAL     = 'general',     'General'

    user                 = models.OneToOneField(
        User, on_delete=models.CASCADE, related_name='interviewer_profile'
    )
    department           = models.CharField(max_length=100, blank=True)
    expertise_areas      = models.JSONField(default=list, blank=True)
    # e.g. ["Python", "System Design", "Leadership"]
    specialisations      = models.JSONField(default=list, blank=True)
    years_of_experience  = models.PositiveIntegerField(default=0)
    max_interviews_per_week = models.PositiveIntegerField(default=5)
    is_available         = models.BooleanField(default=True)
    bio                  = models.TextField(blank=True)
    linkedin             = models.URLField(blank=True)
    total_interviews_conducted = models.PositiveIntegerField(default=0)
    avg_score_given      = models.FloatField(default=0)  # rolling avg of scores submitted
   
    class Meta:
        db_table = 'interviewer_profiles'

    def __str__(self):
        return f"InterviewerProfile({self.user.email})"