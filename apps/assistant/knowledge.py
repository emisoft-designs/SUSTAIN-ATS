"""
apps/assistant/knowledge.py

KnowledgeService — RAG ingestion and retrieval pipeline using pgvector.

Two distinct pipelines:

  INGESTION  (triggered on document activation, runs in a Celery task)
  ─────────────────────────────────────────────────────────────────────
  1. Fetch the .md file from Supabase storage.
  2. Parse role-access annotations (<!-- role: admin --> comments).
  3. Split into semantic chunks (RecursiveCharacterTextSplitter).
  4. Generate embeddings for each chunk via the configured embedder.
  5. Bulk-insert KnowledgeChunk rows (with pgvector embeddings).
  6. Update KnowledgeDocument.embed_status → READY.

  RETRIEVAL  (called on every chat request, fast path)
  ─────────────────────────────────────────────────────────────────────
  1. Embed the user's query.
  2. Query pgvector for the top-K most similar chunks, filtered to the
     user's role rank (KnowledgeChunk.min_role <= user_role_rank).
  3. Return chunk text as a single context string for the LLM prompt.

FALLBACK
  If no document is active or embedding is in progress, falls back to
  FALLBACK_KNOWLEDGE (hardcoded below) injected as plain text — no RAG.
"""
import logging
import re
import textwrap
from typing import Optional

import requests
import numpy as np

logger = logging.getLogger("apps.assistant")

MAX_CONTEXT_CHARS = 6_000    # per-retrieved-chunk total injected into prompt
CHUNK_SIZE        = 800      # characters per chunk (tune to your model)
CHUNK_OVERLAP     = 120      # overlap between adjacent chunks
TOP_K             = 5        # number of chunks to retrieve per query


# ─────────────────────────────────────────────────────────────────────────────
# Fallback Knowledge Base  (used during bootstrap / embedding in progress)
# ─────────────────────────────────────────────────────────────────────────────

def load_markdown(file_path: str) -> str:
    with open(file_path, "r", encoding="utf-8") as f:
        content = f.read()
    return content


# Usage
FALLBACK_KNOWLEDGE_TEXT = load_markdown("fallback_k0.md")
FALLBACK_KNOWLEDGE = textwrap.dedent(FALLBACK_KNOWLEDGE_TEXT).strip()


# ─────────────────────────────────────────────────────────────────────────────
# Embedder  (swap implementation here — never changes the rest of the system)
# ─────────────────────────────────────────────────────────────────────────────

class Embedder:
    """
    Thin wrapper around sentence-transformers for local, free embeddings.

    Model: all-MiniLM-L6-v2  (384 dims) — configured via settings.EMBEDDING_MODEL.
    The model is loaded once per process and cached on the class for reuse.
    """

    _model = None

    @classmethod
    def embed(cls, text: str) -> list[float]:
        return cls.embed_batch([text])[0]

    @classmethod
    def embed_batch(cls, texts: list[str]) -> list[list[float]]:
        from django.conf import settings
        from sentence_transformers import SentenceTransformer

        model_name = getattr(settings, "EMBEDDING_MODEL", "all-MiniLM-L6-v2")
        if cls._model is None:
            cls._model = SentenceTransformer(model_name)
        return cls._model.encode(texts, normalize_embeddings=True).tolist()


# ─────────────────────────────────────────────────────────────────────────────
# KnowledgeService
# ─────────────────────────────────────────────────────────────────────────────

class KnowledgeService:
    """
    Manages the full lifecycle: ingestion, activation, and RAG retrieval.
    """

    # Module-level query-embedding cache (tiny LRU — avoids re-embedding
    # the same query text within a single process lifetime)
    _query_cache: dict = {}
    _CACHE_MAX = 256

    # ── Public API ────────────────────────────────────────────────────────────

    @classmethod
    def activate(cls, doc_id: str, activated_by=None):
        """
        1. Deactivate all other documents.
        2. Set this document as active.
        3. Trigger the Celery embedding task.
        Returns the document instance.
        """
        from .models import KnowledgeDocument
        from django.db import transaction

        with transaction.atomic():
            KnowledgeDocument.objects.filter(is_active=True).update(is_active=False)
            doc = KnowledgeDocument.objects.select_for_update().get(id=doc_id)
            doc.is_active    = True
            doc.embed_status = KnowledgeDocument.Status.PENDING
            doc.embed_error  = ""
            doc.save(update_fields=["is_active", "embed_status", "embed_error", "updated_at"])

        # Kick off async ingestion
        from .tasks import embed_knowledge_document
        embed_knowledge_document.delay(str(doc.id))

        logger.info(f"KnowledgeService: activated '{doc.title}' — embedding queued.")
        return doc

    @classmethod
    def retrieve_context(cls, query: str, user=None, top_k: int = TOP_K) -> str:
        """
        Retrieve the top-K relevant chunks for a query, filtered by user role.
        Returns a formatted context string ready to inject into the LLM prompt.
        Falls back to FALLBACK_KNOWLEDGE if no chunks are available.
        """
        from .models import KnowledgeDocument, KnowledgeChunk, user_role_rank, ROLE_RANK

        # Check if we have a ready document
        doc = KnowledgeDocument.objects.filter(
            is_active=True, embed_status=KnowledgeDocument.Status.READY
        ).first()

        if not doc:
            logger.debug("KnowledgeService: no ready document — using fallback.")
            return FALLBACK_KNOWLEDGE

        # Determine which min_role values the user is allowed to see
        user_rank = user_role_rank(user)
        allowed_roles = [role for role, rank in ROLE_RANK.items() if rank <= user_rank]
        # Deduplicate (visitor=public=0)
        allowed_roles = list(set(allowed_roles))

        # Embed the query
        query_embedding = cls._embed_query(query)

        # pgvector cosine similarity search — Django ORM with pgvector
        # Requires pgvector.django: CosineDistance or L2Distance
        from pgvector.django import CosineDistance

        chunks = (
            KnowledgeChunk.objects
            .filter(document=doc, min_role__in=allowed_roles)
            .alias(distance=CosineDistance("embedding", query_embedding))
            .filter(distance__lte=0.55)          # similarity threshold
            .order_by(CosineDistance("embedding", query_embedding))[:top_k]
        )

        if not chunks:
            logger.debug("KnowledgeService: no similar chunks found — using fallback.")
            return FALLBACK_KNOWLEDGE

        # Format chunks for the prompt
        parts = []
        for chunk in chunks:
            header = f"[{chunk.section}]" if chunk.section else f"[chunk {chunk.chunk_index}]"
            parts.append(f"{header}\n{chunk.content}")

        context = "\n\n---\n\n".join(parts)
        return context[:MAX_CONTEXT_CHARS]

    @classmethod
    def get_version(cls) -> str:
        from .models import KnowledgeDocument
        doc = KnowledgeDocument.objects.filter(is_active=True).values("version").first()
        return doc["version"] if doc else "fallback"

    # ── Ingestion (called from Celery task) ───────────────────────────────────

    @classmethod
    def ingest_document(cls, doc_id: str):
        """
        Full ingestion pipeline for a KnowledgeDocument.
        Called by the embed_knowledge_document Celery task.
        """
        from .models import KnowledgeDocument, KnowledgeChunk

        doc = KnowledgeDocument.objects.get(id=doc_id)
        doc.embed_status = KnowledgeDocument.Status.EMBEDDING
        doc.save(update_fields=["embed_status"])

        try:
            # 1. Fetch raw Markdown
            raw_md = cls._fetch_markdown(doc.document_url)

            # 2. Parse role annotations and split into (text, min_role, section) tuples
            annotated_chunks = cls._parse_and_chunk(raw_md)

            # 3. Delete old chunks for this document
            KnowledgeChunk.objects.filter(document=doc).delete()

            # 4. Embed in batches and bulk-insert
            texts = [c["content"] for c in annotated_chunks]
            embeddings = Embedder.embed_batch(texts)

            chunk_objects = [
                KnowledgeChunk(
                    document=doc,
                    chunk_index=i,
                    content=c["content"],
                    min_role=c["min_role"],
                    section=c["section"],
                    embedding=embeddings[i],
                )
                for i, c in enumerate(annotated_chunks)
            ]
            KnowledgeChunk.objects.bulk_create(chunk_objects, batch_size=100)

            doc.embed_status = KnowledgeDocument.Status.READY
            doc.chunk_count  = len(chunk_objects)
            doc.embed_error  = ""
            doc.save(update_fields=["embed_status", "chunk_count", "embed_error", "updated_at"])

            logger.info(
                f"KnowledgeService: ingested '{doc.title}' — "
                f"{len(chunk_objects)} chunks embedded."
            )

        except Exception as exc:
            doc.embed_status = KnowledgeDocument.Status.FAILED
            doc.embed_error  = str(exc)
            doc.save(update_fields=["embed_status", "embed_error", "updated_at"])
            logger.error(f"KnowledgeService: ingestion failed for '{doc.title}': {exc}", exc_info=True)
            raise

    # ── Private helpers ───────────────────────────────────────────────────────

    @classmethod
    def _embed_query(cls, text: str) -> list[float]:
        """Embed a query string with a small module-level LRU cache."""
        if text in cls._query_cache:
            return cls._query_cache[text]
        embedding = Embedder.embed(text)
        if len(cls._query_cache) >= cls._CACHE_MAX:
            # Evict oldest entry
            cls._query_cache.pop(next(iter(cls._query_cache)))
        cls._query_cache[text] = embedding
        return embedding

    @staticmethod
    def _fetch_markdown(url: str) -> str:
        response = requests.get(url, timeout=15)
        response.raise_for_status()
        return response.text

    @staticmethod
    def _parse_and_chunk(markdown: str) -> list[dict]:
        """
        1. Extract <!-- role: <level> --> annotations.
        2. Track current heading section.
        3. Split with RecursiveCharacterTextSplitter.
        4. Return list of {content, min_role, section}.

        Annotation syntax in the .md file:
            <!-- role: admin -->
            ## Internal Targets
            ...
            <!-- role: public -->   ← resets to public

        Any chunk that falls under an annotated section inherits that role.
        """
        from langchain_text_splitters import RecursiveCharacterTextSplitter

        splitter = RecursiveCharacterTextSplitter(
            chunk_size=CHUNK_SIZE,
            chunk_overlap=CHUNK_OVERLAP,
            separators=["\n## ", "\n### ", "\n\n", "\n", " "],
        )

        # Parse role and section annotations line by line
        lines = markdown.splitlines(keepends=True)
        current_role    = "public"
        current_section = ""
        segments: list[dict] = []
        buffer: list[str] = []

        role_pattern    = re.compile(r"<!--\s*role:\s*(\w+)\s*-->", re.IGNORECASE)
        heading_pattern = re.compile(r"^#{1,4}\s+(.+)")

        def flush(role, section):
            text = "".join(buffer).strip()
            if text:
                segments.append({"text": text, "min_role": role, "section": section})
            buffer.clear()

        for line in lines:
            role_match = role_pattern.match(line.strip())
            if role_match:
                flush(current_role, current_section)
                current_role = role_match.group(1).lower()
                continue

            heading_match = heading_pattern.match(line)
            if heading_match:
                flush(current_role, current_section)
                current_section = heading_match.group(1).strip()

            buffer.append(line)

        flush(current_role, current_section)

        # Now chunk each segment
        result = []
        for seg in segments:
            chunks = splitter.split_text(seg["text"])
            for chunk in chunks:
                if chunk.strip():
                    result.append({
                        "content":  chunk.strip(),
                        "min_role": seg["min_role"],
                        "section":  seg["section"],
                    })

        return result