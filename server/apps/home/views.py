"""
apps/home/views.py — Home / dashboard statistics endpoint

Exposes a single read-only endpoint that aggregates platform-wide KPIs
for the home page. Results are Redis-cached for 5 minutes.

Endpoint: GET /api/v1/home/stats/
"""
import logging
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

from core.mixins import ActionResponseMixin
from .services import HomeStatsService
from .serializers import PlatformStatsSerializer

logger = logging.getLogger('apps.home')


class PlatformStatsView(ActionResponseMixin, APIView):
    """
    Platform-wide statistics for the home / dashboard page.

    Returns aggregated counts and KPIs across candidates, recruiters, jobs,
    applications, interviews, matching, and onboarding.

    Response is cached for 5 minutes.  Admins and board members can append
    ?refresh=1 to bypass the cache and force a live recompute.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        force_refresh = request.query_params.get('refresh') == '1'
        # Only admins / board members may force-refresh
        if force_refresh and request.user.role not in ('admin', 'super_admin', 'board'):
            force_refresh = False

        try:
            stats = HomeStatsService.get_stats(use_cache=not force_refresh)
            serializer = PlatformStatsSerializer(stats)
            return self.success_response(data=serializer.data)
        except Exception as exc:
            logger.error(f"PlatformStatsView failed: {exc}", exc_info=True)
            return self.error_response("Failed to retrieve platform statistics.")
