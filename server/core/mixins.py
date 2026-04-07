"""
apps/core/mixins.py — Reusable ViewSet mixins
"""
import logging
from django.core.exceptions import ImproperlyConfigured
from rest_framework.response import Response
from rest_framework import status

logger = logging.getLogger('apps.core')


class ActionResponseMixin:
    """Provides a standardised success response for custom actions."""

    def success_response(self, data=None, message='Success', status_code=status.HTTP_200_OK):
        return Response({'message': message, 'data': data}, status=status_code)

    def error_response(self, message='Error', status_code=status.HTTP_400_BAD_REQUEST):
        return Response({'error': True, 'detail': message}, status=status_code)


class LoggingMixin:
    """Logs incoming requests at the view level."""

    def dispatch(self, request, *args, **kwargs):
        user = getattr(request, 'user', None)
        user_id = getattr(user, 'id', 'anon') if user and user.is_authenticated else 'anon'
        logger.info(f"[{type(self).__name__}] {request.method} {request.path} user={user_id}")
        return super().dispatch(request, *args, **kwargs)


class OwnedQuerysetMixin:
    """Filters queryset to objects owned by the current user (via `user` FK)."""
    owner_field = 'user'

    # def get_queryset(self):
    #     qs = super().get_queryset()
    #     if self.request.user.is_authenticated:
    #         return qs.filter(**{self.owner_field: self.request.user})
    #     return qs.none()
    
    def get_queryset(self):
        qs = super().get_queryset()
        if not self.request.user.is_authenticated:
            return qs.none()
        # Validate that owner_field exists on the model to surface misconfiguration early
        
        model = qs.model
        field_parts = self.owner_field.split('__')
        if not hasattr(model, field_parts[0]):
            raise ImproperlyConfigured(
                f"{type(self).__name__}.owner_field='{self.owner_field}' does not exist on {model.__name__}."
            )
        return qs.filter(**{self.owner_field: self.request.user})