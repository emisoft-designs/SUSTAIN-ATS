"""
apps/jobs/views.py
"""
import logging
from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from django_filters.rest_framework import DjangoFilterBackend

from core.mixins import ActionResponseMixin, LoggingMixin
from core.permissions import IsRecruiterOrAdmin
from .models import JobPost
from .serializers import JobPostSerializer, JobPostSummarySerializer, JobPostCreateSerializer
from .filters import JobPostFilter
from .services import JobService

logger = logging.getLogger('apps.jobs')


class JobPostViewSet(LoggingMixin, ActionResponseMixin, viewsets.ModelViewSet):
    """
    Job postings endpoint.

    - GET  (unauthenticated) → public listing (summary only, active + published)
    - GET  (authenticated)   → full details
    - POST / PUT / PATCH     → recruiters & admins only
    - DELETE                 → recruiter who posted or admin
    """
    queryset = JobPost.objects.select_related('recruiter').order_by('-created_at')
    filter_backends  = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_class  = JobPostFilter
    search_fields    = ['title', 'company_name', 'location', 'description']
    ordering_fields  = ['created_at', 'deadline', 'salary_min', 'salary_max']

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [AllowAny()]
        if self.action in ('create', 'update', 'partial_update', 'destroy', 'publish', 'unpublish', 'generate_summary'):
            return [IsRecruiterOrAdmin()]
        return [IsAuthenticated()]

    def get_serializer_class(self):
        if self.action == 'create':
            return JobPostCreateSerializer
        if not self.request.user.is_authenticated:
            return JobPostSummarySerializer
        return JobPostSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user

        if not user.is_authenticated:
            return qs.filter(is_active=True, is_published=True)

        if user.role in ('recruiter',):
            return qs.filter(recruiter=user)

        if user.role in ('admin', 'super_admin', 'interviewer', 'board'):
            return qs

        return qs.filter(is_active=True, is_published=True)

    def perform_create(self, serializer):
        JobService.create_job(
            recruiter=self.request.user,
            validated_data=serializer.validated_data,
        )

    def perform_update(self, serializer):
        JobService.update_job(
            job=self.get_object(),
            validated_data=serializer.validated_data,
        )

    @action(detail=True, methods=['post'], permission_classes=[IsRecruiterOrAdmin])
    def publish(self, request, pk=None):
        """Publish a job post to make it visible to candidates."""
        job = self.get_object()
        JobService.publish(job, actor=request.user)
        return self.success_response(message=f"'{job.title}' is now published.")

    @action(detail=True, methods=['post'], permission_classes=[IsRecruiterOrAdmin])
    def unpublish(self, request, pk=None):
        """Unpublish a job post."""
        job = self.get_object()
        JobService.unpublish(job, actor=request.user)
        return self.success_response(message=f"'{job.title}' has been unpublished.")

    @action(detail=True, methods=['get'], permission_classes=[IsRecruiterOrAdmin])
    def pipeline(self, request, pk=None):
        """
        Return the full recruitment pipeline for this job:
        application counts per stage, top matched candidates.
        """
        job = self.get_object()
        try:
            return Response(JobService.get_pipeline_summary(job))
        except Exception as exc:
            logger.error(f"Pipeline view error for job {pk}: {exc}", exc_info=True)
            return self.error_response("Failed to load pipeline.")

    @action(detail=True, methods=['post'], permission_classes=[IsRecruiterOrAdmin])
    def generate_summary(self, request, pk=None):
        """
        Generate (or regenerate) an AI summary for this job post using the LLM.
        Saves the result to job.ai_summary and returns the full job serialized.

        Feature flag: the 'job_summary_enabled' SystemConfiguration key (boolean)
        must be True (or absent — defaults to True).  Admins can toggle this at
        runtime via the SystemConfiguration admin interface without a redeploy.
        """
        from apps.admins.services import SystemConfigService
        if not SystemConfigService.get('job_summary_enabled', default=True):
            return Response(
                {'detail': 'AI job summary generation is currently disabled.'},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        job = self.get_object()
        try:
            JobService.generate_ai_summary(job)
            serializer = JobPostSerializer(job, context={'request': request})
            return Response(serializer.data)
        except Exception as exc:
            logger.error(f"generate_summary failed for job {pk}: {exc}", exc_info=True)
            return self.error_response("AI summary generation failed. Please try again.")

    @action(detail=True, methods=['get'], permission_classes=[IsRecruiterOrAdmin])
    def recommended_candidates(self, request, pk=None):
        """Top AI-matched candidates for this job (post reranking + LLM)."""
        job = self.get_object()
        try:
            from apps.matching.serializers import JobMatchScoreSerializer
            matches = JobService.get_recommended_candidates(job)
            return Response(JobMatchScoreSerializer(matches, many=True).data)
        except Exception as exc:
            logger.error(f"Recommended candidates error for job {pk}: {exc}", exc_info=True)
            return self.error_response("Failed to fetch recommendations.")
