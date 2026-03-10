"""
server/apps/jobs/views.py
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
        if self.action in ('create', 'update', 'partial_update', 'destroy', 'publish', 'unpublish'):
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
            # Guests only see active, published jobs
            return qs.filter(is_active=True, is_published=True)

        if user.role in ('recruiter',):
            # Recruiters see their own jobs
            return qs.filter(recruiter=user)

        if user.role in ('admin', 'super_admin', 'interviewer', 'board'):
            return qs

        # Candidates see active published jobs
        return qs.filter(is_active=True, is_published=True)

    def perform_create(self, serializer):
        instance = serializer.save(recruiter=self.request.user)
        # Trigger embedding generation
        from apps.matching.tasks import generate_job_embedding
        generate_job_embedding.delay(str(instance.id))
        logger.info(f"JobPost {instance.id} created by {self.request.user.id}")

    def perform_update(self, serializer):
        instance = serializer.save()
        # Re-embed and recompute all matches on update
        from apps.matching.tasks import generate_job_embedding, compute_matches_for_job
        generate_job_embedding.delay(str(instance.id))
        compute_matches_for_job.delay(str(instance.id))
        logger.info(f"JobPost {instance.id} updated — re-embedding triggered.")

    @action(detail=True, methods=['post'], permission_classes=[IsRecruiterOrAdmin])
    def publish(self, request, pk=None):
        """Publish a job post to make it visible to candidates."""
        job = self.get_object()
        job.is_published = True
        job.save(update_fields=['is_published'])
        logger.info(f"JobPost {job.id} published by {request.user.id}")
        return self.success_response(message=f"'{job.title}' is now published.")

    @action(detail=True, methods=['post'], permission_classes=[IsRecruiterOrAdmin])
    def unpublish(self, request, pk=None):
        """Unpublish a job post."""
        job = self.get_object()
        job.is_published = False
        job.save(update_fields=['is_published'])
        return self.success_response(message=f"'{job.title}' has been unpublished.")

    @action(detail=True, methods=['get'], permission_classes=[IsRecruiterOrAdmin])
    def pipeline(self, request, pk=None):
        """
        Return the full recruitment pipeline for this job:
        application counts per stage, top matched candidates.
        """
        job = self.get_object()
        try:
            from apps.applications.models import Application
            from apps.applications.serializers import ApplicationSerializer

            applications = Application.objects.filter(job=job).select_related('candidate')
            stage_counts = {}
            for stage, _ in Application.Stage.choices:
                stage_counts[stage] = applications.filter(stage=stage).count()

            return Response({
                'job_id': str(job.id),
                'title': job.title,
                'total_applications': applications.count(),
                'by_stage': stage_counts,
            })
        except Exception as exc:
            logger.error(f"Pipeline view error for job {pk}: {exc}", exc_info=True)
            return self.error_response("Failed to load pipeline.")

    @action(detail=True, methods=['get'], permission_classes=[IsRecruiterOrAdmin])
    def recommended_candidates(self, request, pk=None):
        """Top AI-matched candidates for this job (post reranking + LLM)."""
        job = self.get_object()
        try:
            from apps.matching.models import JobMatchScore
            from apps.matching.serializers import JobMatchScoreSerializer

            matches = JobMatchScore.objects.filter(
                job=job, computed=True
            ).order_by('-ranking_score').select_related('candidate')[:20]

            return Response(JobMatchScoreSerializer(matches, many=True).data)
        except Exception as exc:
            logger.error(f"Recommended candidates error for job {pk}: {exc}", exc_info=True)
            return self.error_response("Failed to fetch recommendations.")