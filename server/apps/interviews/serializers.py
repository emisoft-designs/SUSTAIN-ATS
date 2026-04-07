"""
apps/interviews/serializers.py

Changes  [ADDED]
────────
InterviewerCompanySerializer        — full read serializer for consulting companies
InterviewerCompanySummarySerializer — compact version for embedding in profiles
InterviewerCompanyWriteSerializer   — create/update company records

InterviewerProfileSerializer        — now includes nested company summary,
                                      is_consulting_firm flag
InterviewerProfileUpdateSerializer  — now accepts is_consulting_firm and
                                      company (as PK) for self-service updates

InterviewerRegistrationSerializer   — org_name, org_location, is_consulting_firm
                                      collected at registration; imported by
                                      apps.users.serializers.RegisterSerializer

All other serializers are unchanged.
"""
from rest_framework import serializers
from .models import (
    InterviewProcess, QuestionBank, WrittenAssessment, WrittenAssessmentAnswer,
    LiveInterview, InterviewAvailabilitySlot, InterviewPanelist, InterviewRescheduleRequest,
    InterviewerProfile, InterviewerCompany,
)


# =============================================================================
# Interviewer company serializers  [ADDED]
# =============================================================================

class InterviewerCompanySummarySerializer(serializers.ModelSerializer):
    """Compact company representation for embedding inside profile responses."""
    class Meta:
        model        = InterviewerCompany
        fields       = ['id', 'name', 'location', 'industry', 'logo_url']
        read_only_fields = fields


class InterviewerCompanySerializer(serializers.ModelSerializer):
    """
    Full company read serializer.
    Returned by GET /interviewer-companies/ and GET /interviewer-companies/{id}/.
    """
    interviewer_count = serializers.IntegerField(source='interviewers.count', read_only=True)

    class Meta:
        model  = InterviewerCompany
        fields = [
            'id', 'name', 'location', 'website', 'description',
            'industry', 'company_size', 'logo_url',
            'interviewer_count',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'interviewer_count', 'created_at', 'updated_at']


class InterviewerCompanyWriteSerializer(serializers.ModelSerializer):
    """
    Write serializer for admin create/update of consulting company records.
    """
    class Meta:
        model  = InterviewerCompany
        fields = [
            'name', 'location', 'website', 'description',
            'industry', 'company_size', 'logo_url',
        ]

    def validate_name(self, value):
        return value.strip()

    def validate_location(self, value):
        return value.strip()


# =============================================================================
# Unchanged serializers
# =============================================================================

class QuestionBankSerializer(serializers.ModelSerializer):
    class Meta:
        model  = QuestionBank
        fields = ['id', 'question', 'question_type', 'ai_generated', 'selected', 'order', 'created_at']
        read_only_fields = ['id', 'ai_generated', 'created_at']


class QuestionSelectionSerializer(serializers.Serializer):
    question_ids = serializers.ListField(child=serializers.UUIDField())


class WrittenAssessmentAnswerSerializer(serializers.ModelSerializer):
    class Meta:
        model  = WrittenAssessmentAnswer
        fields = ['id', 'question', 'answer', 'ai_score', 'ai_comment', 'submitted_at']
        read_only_fields = ['id', 'ai_score', 'ai_comment', 'submitted_at']


class WrittenAssessmentSerializer(serializers.ModelSerializer):
    answers = WrittenAssessmentAnswerSerializer(many=True, read_only=True)
    # Frontend-expected aliases
    process_id = serializers.UUIDField(source='process.id', read_only=True)
    due_date   = serializers.DateTimeField(source='deadline', read_only=True)
    score      = serializers.FloatField(source='ai_score', read_only=True, allow_null=True)

    class Meta:
        model  = WrittenAssessment
        fields = ['id', 'process', 'process_id', 'status',
                  'deadline', 'due_date', 'submitted_at',
                  'ai_score', 'score', 'ai_feedback', 'answers', 'created_at']
        read_only_fields = ['id', 'process_id', 'submitted_at',
                            'ai_score', 'score', 'ai_feedback', 'created_at']


class InterviewAvailabilitySlotSerializer(serializers.ModelSerializer):
    class Meta:
        model  = InterviewAvailabilitySlot
        fields = ['id', 'start_time', 'end_time', 'selected', 'selected_at']
        read_only_fields = ['id', 'selected', 'selected_at']


class InterviewPanelistSerializer(serializers.ModelSerializer):
    user_name = serializers.CharField(source='user.get_full_name', read_only=True)

    class Meta:
        model  = InterviewPanelist
        fields = ['id', 'user', 'user_name', 'role', 'created_at']
        read_only_fields = ['id', 'created_at']


class LiveInterviewSerializer(serializers.ModelSerializer):
    availability_slots = InterviewAvailabilitySlotSerializer(many=True, read_only=True)
    panelists          = InterviewPanelistSerializer(many=True, read_only=True)
    # Frontend-expected aliases
    process_id = serializers.UUIDField(source='process.id', read_only=True)
    notes      = serializers.CharField(source='human_notes', read_only=True, default='')

    class Meta:
        model  = LiveInterview
        fields = [
            'id', 'process', 'process_id', 'status',
            'scheduled_at', 'duration_min',
            'meeting_link', 'location',
            'ai_score', 'ai_notes', 'ai_metrics',
            'human_score', 'human_notes', 'notes', 'final_score',
            'availability_slots', 'panelists',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'process_id', 'ai_score', 'ai_notes', 'ai_metrics',
                            'notes', 'final_score', 'created_at', 'updated_at']


class InterviewProcessSerializer(serializers.ModelSerializer):
    written_assessment = WrittenAssessmentSerializer(read_only=True)
    live_interviews    = LiveInterviewSerializer(many=True, read_only=True)
    # 'questions' is the frontend-expected name; 'question_bank' kept for BC
    questions          = QuestionBankSerializer(source='question_bank', many=True, read_only=True)
    question_bank      = QuestionBankSerializer(many=True, read_only=True)

    # Enriched fields derived from the nested application
    application_id   = serializers.UUIDField(source='application.id', read_only=True)
    candidate_name   = serializers.SerializerMethodField()
    candidate_email  = serializers.EmailField(source='application.candidate.email', read_only=True)
    candidate_avatar = serializers.SerializerMethodField()
    job_title        = serializers.CharField(source='application.job.title', read_only=True)
    job_id           = serializers.UUIDField(source='application.job.id', read_only=True)
    company_name     = serializers.CharField(source='application.job.company_name', read_only=True, default='')
    stage            = serializers.CharField(source='application.stage', read_only=True)
    # Convenience singular: the most-recently-created live interview
    live_interview   = serializers.SerializerMethodField()

    def get_candidate_name(self, obj) -> str:
        user = obj.application.candidate
        return user.get_full_name() or user.email

    def get_candidate_avatar(self, obj) -> str:
        user = obj.application.candidate
        for attr in ('avatar_url', 'photo_url', 'profile_picture'):
            val = getattr(user, attr, None)
            if val:
                return val
        return ''

    def get_live_interview(self, obj):
        li = obj.live_interviews.order_by('-created_at').first()
        if li:
            return LiveInterviewSerializer(li).data
        return None

    class Meta:
        model  = InterviewProcess
        fields = [
            'id', 'application', 'application_id', 'status',
            'ai_score', 'human_score', 'final_score',
            # Enriched candidate / job context
            'candidate_name', 'candidate_email', 'candidate_avatar',
            'job_title', 'job_id', 'company_name', 'stage',
            # Relations
            'written_assessment',
            'live_interviews', 'live_interview',
            'questions', 'question_bank',
            'created_at', 'updated_at',
        ]
        read_only_fields = ['id', 'ai_score', 'human_score', 'final_score',
                            'created_at', 'updated_at']


class RescheduleRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model  = InterviewRescheduleRequest
        fields = ['id', 'interview', 'reason', 'status', 'created_at']
        read_only_fields = ['id', 'status', 'created_at']


class HumanScoreSerializer(serializers.Serializer):
    score = serializers.FloatField(min_value=0, max_value=10)
    notes = serializers.CharField(required=False, allow_blank=True)


class SlotSelectionSerializer(serializers.Serializer):
    slot_id = serializers.UUIDField()


# =============================================================================
# Interviewer profile serializers  [UPDATED]
# =============================================================================

class InterviewerProfileSerializer(serializers.ModelSerializer):
    """
    Full profile read serializer.
    Now includes nested company summary and is_consulting_firm flag.
    """
    user_email = serializers.CharField(source='user.email',          read_only=True)
    user_name  = serializers.SerializerMethodField()
    company    = InterviewerCompanySummarySerializer(read_only=True)  # [ADDED] nested company

    class Meta:
        model  = InterviewerProfile
        fields = [
            'id', 'user', 'user_email', 'user_name',
            # Company affiliation  [ADDED]
            'company', 'is_consulting_firm',
            # Individual profile
            'department', 'expertise_areas', 'specialisations',
            'years_of_experience', 'max_interviews_per_week',
            'is_available', 'bio', 'linkedin',
            'total_interviews_conducted', 'avg_score_given',
            'created_at', 'updated_at',
        ]
        read_only_fields = [
            'id', 'user', 'company',
            'total_interviews_conducted', 'avg_score_given',
            'created_at', 'updated_at',
        ]

    def get_user_name(self, obj) -> str:
        return obj.user.get_full_name()


class InterviewerProfileUpdateSerializer(serializers.ModelSerializer):
    """
    Write serializer for profile self-updates (PATCH /interviewer-profiles/me/).

    company field  [ADDED]
    ──────────────
    Accepted as a PK (UUID) so an interviewer can link themselves to an
    existing consulting company post-registration (e.g. they forgot to fill
    in the company at sign-up, or they moved firms).

    Validation rule: if is_consulting_firm=True the company field must also
    be provided (or already be set on the instance).
    """
    company = serializers.PrimaryKeyRelatedField(
        queryset=InterviewerCompany.objects.all(),
        required=False,
        allow_null=True,
        help_text="UUID of an existing InterviewerCompany to link this profile to.",
    )

    class Meta:
        model  = InterviewerProfile
        fields = [
            # Company affiliation  [ADDED]
            'company', 'is_consulting_firm',
            # Individual profile
            'department', 'expertise_areas', 'specialisations',
            'years_of_experience', 'max_interviews_per_week',
            'is_available', 'bio', 'linkedin',
        ]

    def validate(self, data):
        """
        When is_consulting_firm is being set to True, the company must either
        be supplied in this update OR already be set on the existing instance.
        """
        is_consulting = data.get('is_consulting_firm')
        company       = data.get('company')

        # Only validate when is_consulting_firm is explicitly being set to True
        if is_consulting is True:
            # Check if company is being supplied now OR already exists on profile
            instance_company = getattr(self.instance, 'company', None) if self.instance else None
            if not company and not instance_company:
                raise serializers.ValidationError({
                    'company': (
                        "A company must be linked when is_consulting_firm is True. "
                        "Provide a company UUID or create one via POST /interviewer-companies/."
                    )
                })
        return data


# =============================================================================
# Interviewer registration serializer  [ADDED]
# =============================================================================

class InterviewerRegistrationSerializer(serializers.Serializer):
    """
    Extended registration fields for interviewer accounts that represent
    external consulting or staffing companies.

    Design intent
    ─────────────
    Interviewers fall into two categories:

      Internal / individual
        An employee of the hiring organisation or an independent contractor.
        is_consulting_firm=False (default).
        No org data needed — company fields are ignored even if supplied.

      Consulting / staffing firm  [is_consulting_firm=True]
        The interviewer represents an external company providing interview
        services.  org_name and org_location are then required and used to
        create an InterviewerCompany record, linked to the profile.

    This mirrors the recruiter registration pattern (_pending_org_data) so
    the same ephemeral attribute mechanism is reused.

    Individual identity (first_name, last_name) on the Account model describes
    the person conducting the interview — not the consulting firm — consistent
    with the recruiter identity model.

    Flow
    ────
    RegisterSerializer (users app) includes these fields when role='interviewer'.
    Validated data is attached as _pending_org_data on the user instance before
    save().  The interviews app post_save signal reads that attribute, resolves
    or creates the InterviewerCompany, and links it to the InterviewerProfile.
    """
    is_consulting_firm = serializers.BooleanField(
        default=False,
        required=False,
        help_text=(
            "Set to true if you represent an external consulting or staffing "
            "company that provides interview services. "
            "When true, org_name and org_location become required."
        ),
    )
    org_name = serializers.CharField(
        max_length=255,
        required=False,
        allow_blank=True,
        help_text="Required when is_consulting_firm=true. Name of the consulting company.",
    )
    org_location = serializers.CharField(
        max_length=255,
        required=False,
        allow_blank=True,
        help_text="Required when is_consulting_firm=true. Primary location of the company.",
    )

    def validate_org_name(self, value):
        return value.strip()

    def validate_org_location(self, value):
        return value.strip()

    def validate(self, data):
        """
        org_name and org_location are required only when is_consulting_firm=True.
        When is_consulting_firm=False, org fields are stripped so they never
        reach the signal.
        """
        is_consulting = data.get('is_consulting_firm', False)
        org_name      = data.get('org_name', '').strip()
        org_location  = data.get('org_location', '').strip()

        if is_consulting:
            errors = {}
            if not org_name:
                errors['org_name'] = (
                    "Organisation name is required when is_consulting_firm is true."
                )
            if not org_location:
                errors['org_location'] = (
                    "Organisation location is required when is_consulting_firm is true."
                )
            if errors:
                raise serializers.ValidationError(errors)
        else:
            # Individual / internal — strip org fields to keep the signal clean
            data.pop('org_name', None)
            data.pop('org_location', None)

        return data