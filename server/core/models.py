"""
Core abstract models.
"""

# =============================================================================
# server/core/models.py
# Abstract base models — shared across all apps
# =============================================================================

import uuid
import logging
from django.db import models

logger = logging.getLogger(__name__)


class TimeStampedModel(models.Model):
    """Abstract base with created_at / updated_at on every model."""
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class UUIDModel(models.Model):
    """Abstract base that replaces integer PK with UUID."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)

    class Meta:
        abstract = True


class BaseModel(UUIDModel, TimeStampedModel):
    """Combine UUID PK + timestamps. Use this as the standard base."""
    class Meta:
        abstract = True
        ordering = ["-created_at"]  # Consistent default ordering across all models
        get_latest_by = "created_at"
