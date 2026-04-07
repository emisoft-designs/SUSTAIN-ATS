"""
server/apps/matching/views.py
"""
import logging
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from core.mixins import ActionResponseMixin, LoggingMixin
from core.permissions import IsInternalStaff, IsCandidate
from .models import JobMatchScore
from .serializers import JobMatchScoreSerializer

logger = logging.getLogger('apps.matching')


class JobMatchScoreViewSet(LoggingMixin, ActionResponseMixin, viewsets.ReadOnlyModelViewSet):
    """
    Read-only access to match scores.
    - Internal staff: see all matches, filterable by job or candidate
    - Candidates: see their own recommended jobs
    """
    queryset           = JobMatchScore.objects.select_related(
        'candidate', 'candidate__candidate_profile', 'job',
    ).order_by('-ranking_score')
    serializer_class   = JobMatchScoreSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        qs   = super().get_queryset()

        if user.is_internal:
            job_id       = self.request.query_params.get('job_id')
            candidate_id = self.request.query_params.get('candidate_id')
            if job_id:
                qs = qs.filter(job_id=job_id)
            if candidate_id:
                qs = qs.filter(candidate_id=candidate_id)
            return qs

        # Candidates only see their own
        return qs.filter(candidate=user, computed=True)

    @action(detail=False, methods=['get'], url_path='my-jobs')
    def recommended_jobs(self, request):
        """Candidates: list AI-recommended jobs for the current user."""
        matches = (
            JobMatchScore.objects
            .filter(candidate=request.user, computed=True)
            .order_by('-ranking_score')
            .select_related('job', 'candidate', 'candidate__candidate_profile')[:20]
        )
        return Response(JobMatchScoreSerializer(matches, many=True).data)

    @action(detail=False, methods=['get'], url_path='by-application')
    def by_application(self, request):
        """
        GET /api/v1/matching/scores/by-application/?candidate_id=X&job_id=Y
        Return a single match score for an application pair.
        Accessible by internal staff (for recruiter dialog) and the candidate themselves.
        """
        candidate_id = request.query_params.get('candidate_id')
        job_id       = request.query_params.get('job_id')
        if not candidate_id or not job_id:
            return self.error_response("Both 'candidate_id' and 'job_id' are required.")

        user = request.user
        qs = JobMatchScore.objects.select_related(
            'candidate', 'candidate__candidate_profile', 'job',
        )
        if user.is_internal:
            qs = qs.filter(candidate_id=candidate_id, job_id=job_id)
        else:
            # Candidates may only see their own
            qs = qs.filter(candidate=user, job_id=job_id)

        match = qs.first()
        if not match:
            return Response({'detail': 'No match score found.'}, status=status.HTTP_404_NOT_FOUND)
        return Response(JobMatchScoreSerializer(match).data)

    @action(detail=False, methods=['post'], permission_classes=[IsInternalStaff], url_path='trigger')
    def trigger_match(self, request):
        """Manually trigger matching for a candidate ↔ job pair."""
        candidate_id = request.data.get('candidate_id')
        job_id       = request.data.get('job_id')
        if not candidate_id or not job_id:
            return self.error_response("Both 'candidate_id' and 'job_id' are required.")
        try:
            from .tasks import compute_job_match
            compute_job_match.delay(str(candidate_id), str(job_id))
            return self.success_response(message="Matching queued successfully.")
        except Exception as exc:
            logger.error(f"Manual match trigger failed: {exc}", exc_info=True)
            return self.error_response("Failed to queue matching.")

    @action(detail=False, methods=['post'], permission_classes=[IsInternalStaff], url_path='trigger-llm')
    def trigger_llm_review(self, request):
        """Trigger LLM review for top matches of a job."""
        job_id = request.data.get('job_id')
        if not job_id:
            return self.error_response("'job_id' is required.")
        try:
            from .tasks import run_llm_review_for_top_matches
            run_llm_review_for_top_matches.delay(str(job_id))
            return self.success_response(message="LLM review queued.")
        except Exception as exc:
            logger.error(f"LLM review trigger failed: {exc}", exc_info=True)
            return self.error_response("Failed to queue LLM review.")