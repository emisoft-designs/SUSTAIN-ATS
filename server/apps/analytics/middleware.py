"""
apps/analytics/middleware.py — Request logging middleware
"""
import logging
import time

logger = logging.getLogger('apps.analytics')


class RequestLoggingMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        start = time.time()
        response = self.get_response(request)
        duration_ms = round((time.time() - start) * 1000, 2)

        logger.info(
            f"[{request.method}] {request.path} "
            f"status={response.status_code} "
            f"user={getattr(getattr(request, 'user', None), 'id', 'anon')} "
            f"duration={duration_ms}ms"
        )
        return response