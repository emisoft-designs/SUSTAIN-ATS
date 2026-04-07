"""
apps/core/exceptions.py — Global DRF exception handler + custom exceptions
"""
import logging
from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status

logger = logging.getLogger('apps.core')


def custom_exception_handler(exc, context):
    """
    Wraps DRF's default handler with structured error envelopes and logging.
    """
    response = exception_handler(exc, context)

    if response is not None:
        view = context.get('view', None)
        view_name = type(view).__name__ if view else 'UnknownView'

        logger.warning(
            f"[{view_name}] HTTP {response.status_code}: {exc}",
            exc_info=exc,
        )

        response.data = {
            'error': True,
            'status_code': response.status_code,
            'detail': response.data,
        }
    else:
        # Unhandled exception
        view = context.get('view', None)
        view_name = type(view).__name__ if view else 'UnknownView'
        logger.exception(f"Unhandled exception in {view_name}: {exc}")
        response = Response(
            {
                'error': True,
                'status_code': 500,
                'detail': 'An unexpected error occurred. Please try again later.',
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    return response


# ── Custom Exception Classes ────────────────────────────────────────────────

class ATSException(Exception):
    """Base ATS exception."""
    pass


class MatchingNotReadyError(ATSException):
    """Raised when embedding/matching is still being computed."""
    pass


class InvalidStageTransitionError(ATSException):
    """Raised when an application stage transition is not allowed."""
    pass


class InterviewSchedulingError(ATSException):
    """Raised when interview scheduling fails."""
    pass



class EmbeddingGenerationError(ATSException):   
    """Raised when embedding generation fails."""    
    pass

class ExternalServiceError(ATSException):
    """Raised when a third-party service (HackerRank, Codility, etc.) call fails."""
    pass

class ResourceNotFoundError(ATSException):
    """Domain-level 404 — raise from service layer, convert in views."""
    pass

class DuplicateApplicationError(ATSException):
    """Raised when a candidate applies to a job they already applied to."""
    pass