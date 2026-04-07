# =============================================================================
# server/core/utils.py
# Pure helper functions — no Django imports where avoidable
# =============================================================================

import hashlib
import logging
from typing import Optional

logger = logging.getLogger(__name__)


def build_text_for_embedding(*parts: Optional[str], separator: str = "\n\n") -> str:
    """Concatenate non-empty string parts for embedding generation."""
    return separator.join(p.strip() for p in parts if p and p.strip())


def truncate_text(text: str, max_chars: int = 8000) -> str:
    """Truncate text to fit embedding model context windows."""
    if len(text) <= max_chars:
        return text
    logger.warning("text_truncated", extra={"original_length": len(text), "max_chars": max_chars})
    return text[:max_chars]


def safe_float(value, default: float = 0.0) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def content_hash(text: str) -> str:
    """SHA-256 hash of text — used to detect if embedding needs recomputation."""
    return hashlib.sha256(text.encode("utf-8")).hexdigest()