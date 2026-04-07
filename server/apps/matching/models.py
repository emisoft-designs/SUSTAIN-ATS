"""
server/apps/matching/models.py — AI matching scores and results
"""
import uuid
from django.db import models
from django.contrib.auth import get_user_model

User = get_user_model()


class JobMatchScore(models.Model):
    """
    Stores the full AI-computed match between a candidate and a job post.
    Pipeline: embed → similarity search → rerank → LLM review
    """
    id               = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    candidate        = models.ForeignKey(User, on_delete=models.CASCADE, related_name='job_matches')
    job              = models.ForeignKey('jobs.JobPost', on_delete=models.CASCADE, related_name='candidate_matches')

    # Step 1: Cosine similarity from pgvector
    similarity_score = models.FloatField(default=0)

    # Step 2: Reranker score (cross-encoder model)
    rerank_score     = models.FloatField(default=0)

    # Step 3: Aggregated ranking score (weighted combination)
    ranking_score    = models.FloatField(default=0)

    llm_score        = models.FloatField(default=0)

    # Step 4: LLM-generated justification & recommendation
    confidence        = models.FloatField(default=0)
    justification     = models.TextField(blank=True)
    strengths         = models.JSONField(default=list)
    gaps              = models.JSONField(default=list)
    recommendation    = models.CharField(max_length=50, blank=True)  # 'strong_match', 'match', 'weak_match'

    model_version     = models.CharField(max_length=30, default='v1')
    computed          = models.BooleanField(default=False, db_index=True)
    llm_reviewed      = models.BooleanField(default=False)

    computed_at       = models.DateTimeField(null=True, blank=True)
    created_at        = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table        = 'job_match_scores'
        unique_together = ('candidate', 'job')
        indexes         = [
            models.Index(fields=['job', '-ranking_score']),
            models.Index(fields=['candidate', '-ranking_score']),
            models.Index(fields=['computed']),
        ]

    def __str__(self):
        return f"{self.candidate} ↔ {self.job} [{self.ranking_score:.2f}]"