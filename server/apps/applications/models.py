"""
server/apps/applications/models.py — Applications + recruitment pipeline
"""
import uuid
from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()


class Application(models.Model):
    """
    A candidate's application to a job.
    Tracks stage through the full ATS pipeline.
    """
    class Status(models.TextChoices):
        ACTIVE    = 'active',     'Active'
        WITHDRAWN = 'withdrawn',  'Withdrawn'
        REJECTED  = 'rejected',   'Rejected'
        ACCEPTED  = 'accepted',   'Accepted'
        ON_HOLD   = 'on_hold',    'On Hold'

    class Stage(models.TextChoices):
        APPLIED       = 'applied',       'Applied'
        SCREENING     = 'screening',     'CV Screening'          # Phase 1
        BACKGROUND    = 'background',    'Background Check'      # Phase 2
        ASSESSMENT    = 'assessment',    'Written Assessment'    # Phase 3
        VIDEO_INTRO   = 'video_intro',   'Self Introduction'     # Phase 4
        INTERVIEW     = 'interview',     'Live Interview'        # Phase 5
        OFFER         = 'offer',         'Offer Extended'
        HIRED         = 'hired',         'Hired'
        REJECTED      = 'rejected',      'Rejected'

    # Stage transition map — defines allowed next stages
    STAGE_TRANSITIONS = {
        Stage.APPLIED:     [Stage.SCREENING,   Stage.REJECTED],
        Stage.SCREENING:   [Stage.BACKGROUND,  Stage.REJECTED],
        Stage.BACKGROUND:  [Stage.ASSESSMENT,  Stage.REJECTED],
        Stage.ASSESSMENT:  [Stage.VIDEO_INTRO, Stage.REJECTED],
        Stage.VIDEO_INTRO: [Stage.INTERVIEW,   Stage.REJECTED],
        Stage.INTERVIEW:   [Stage.OFFER,       Stage.REJECTED],
        Stage.OFFER:       [Stage.HIRED,       Stage.REJECTED],
        Stage.HIRED:       [],
        Stage.REJECTED:    [],
    }

    id           = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    candidate    = models.ForeignKey(User, on_delete=models.CASCADE, related_name='applications', db_index=True)
    job          = models.ForeignKey('jobs.JobPost', on_delete=models.CASCADE, related_name='applications', db_index=True)
    stage        = models.CharField(max_length=20, choices=Stage.choices, default=Stage.APPLIED, db_index=True)
    status       = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE, db_index=True)

    # Scoring (aggregated from matching, interview, AI, etc.)
    match_score             = models.FloatField(default=0)
    interview_score         = models.FloatField(default=0)
    final_score             = models.FloatField(default=0)
    confidence              = models.FloatField(default=0)
    
    is_cleared              = models.BooleanField(default=False)

    # Recruiter decision
    recruiter_approved  = models.BooleanField(null=True, blank=True)  # None=pending, True=approved, False=rejected
    recruiter_notes     = models.TextField(blank=True)
    approved_by         = models.ForeignKey(
        User, on_delete=models.SET_NULL, null=True, blank=True,
        related_name='approved_applications',
    )
    approved_at         = models.DateTimeField(null=True, blank=True)

    resume_url    = models.URLField(blank=True)
    cover_letter  = models.TextField(blank=True)
    feedback      = models.TextField(blank=True)

    created_at    = models.DateTimeField(auto_now_add=True)
    updated_at    = models.DateTimeField(auto_now=True)

    class Meta:
        db_table        = 'ats_applications'
        ordering        = ['-created_at']
        unique_together = ('candidate', 'job')
        indexes         = [
            models.Index(fields=['candidate']),
            models.Index(fields=['job']),
            models.Index(fields=['stage']),
            models.Index(fields=['status']),
        ]

    def __str__(self):
        return f"{self.candidate} → {self.job} [{self.stage}]"

    def can_advance_to(self, next_stage):
        return next_stage in self.STAGE_TRANSITIONS.get(self.stage, [])


class ApplicationStageLog(models.Model):
    """Immutable audit log of every stage change."""
    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    application = models.ForeignKey(Application, on_delete=models.CASCADE, related_name='stage_logs')
    from_stage  = models.CharField(max_length=20)
    to_stage    = models.CharField(max_length=20)
    changed_by  = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    notes       = models.TextField(blank=True)
    changed_at  = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'ats_application_stage_logs'
        ordering = ['-changed_at']


class ApplicationVideo(models.Model):
    """
    Stage-gated video submission bound to a specific application.

    Domain boundary:
      This model belongs to the Applications domain because a video submission
      is an artefact of a specific pipeline stage (VIDEO_INTRO, ASSESSMENT),
      not a property of the candidate's global profile.  Stage-gate enforcement
      is the caller's responsibility: uploads should only be permitted when
      application.stage is VIDEO_INTRO or ASSESSMENT.

      For profile-level documents (resume, cover letter) see
      apps.candidates.models.CandidateProfile.

    URL pattern:
      POST  /api/v1/applications/{application_id}/videos/
      GET   /api/v1/applications/{application_id}/videos/
    """
    class VideoType(models.TextChoices):
        INTRO      = 'intro',      'Self Introduction'
        ASSESSMENT = 'assessment', 'Assessment Response'

    # Stages that permit video upload — enforced by the view, not the model.
    ALLOWED_STAGES = {'video_intro', 'assessment'}

    id           = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    application  = models.ForeignKey(
        Application, on_delete=models.CASCADE, related_name='videos',
    )
    video_type   = models.CharField(
        max_length=20, choices=VideoType.choices, default=VideoType.INTRO,
    )
    video_url    = models.URLField()
    duration_sec = models.PositiveIntegerField(default=0)
    transcript   = models.TextField(blank=True)
    ai_score     = models.FloatField(null=True, blank=True)
    ai_feedback  = models.JSONField(default=dict, blank=True)
    reviewed     = models.BooleanField(default=False)
    created_at   = models.DateTimeField(auto_now_add=True)
    updated_at   = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'application_videos'
        ordering = ['-created_at']
        indexes  = [models.Index(fields=['application'])]

    def __str__(self):
        return f"ApplicationVideo({self.application_id})[{self.video_type}]"


class RecruiterApproval(models.Model):
    """
    Recruiter reviews AI-recommended candidates and approves or rejects.
    This is the final recruiter decision point before onboarding.
    """
    class Decision(models.TextChoices):
        PENDING  = 'pending',  'Pending'
        APPROVED = 'approved', 'Approved'
        REJECTED = 'rejected', 'Rejected'
        SHORTLISTED = 'shortlisted', 'Shortlisted'

    id          = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    application = models.OneToOneField(Application, on_delete=models.CASCADE, related_name='recruiter_approval')
    recruiter   = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='approval_decisions')
    decision    = models.CharField(max_length=20, choices=Decision.choices, default=Decision.PENDING)
    notes       = models.TextField(blank=True)
    decided_at  = models.DateTimeField(null=True, blank=True)
    created_at  = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'ats_recruiter_approvals'