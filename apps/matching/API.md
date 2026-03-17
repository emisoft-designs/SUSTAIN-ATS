# Matching App — API Reference

Base path: `/api/v1/matching/`

AI-powered candidate–job matching pipeline using pgvector HNSW similarity search followed by LLM reranking.

**How it works:**
1. When a candidate profile or job is created/updated, embedding vectors are generated asynchronously.
2. `compute_job_match` task computes vector cosine similarity between candidate and job embeddings.
3. `run_llm_review_for_top_matches` task sends top-N matches through an LLM for detailed narrative review.
4. Results are stored as `JobMatchScore` records and surfaced via this API.

---

## Match Scores

### GET `/api/v1/matching/scores/`

List job match scores.

**Auth:** Required
- Internal staff: all scores, filterable by job or candidate
- Candidates: only their own computed scores (recommended jobs)

**Query params (internal staff only):**
- `?job_id=` — filter by job UUID
- `?candidate_id=` — filter by candidate UUID

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "candidate": { "id": "uuid", "full_name": "Ada Lovelace" },
    "job": {
      "id": "uuid",
      "title": "Senior Python Developer",
      "company_name": "Acme Corp",
      "location": "London, UK"
    },
    "vector_score": 0.924,
    "ranking_score": 88.5,
    "llm_review": "Excellent match — candidate has 7 years Python and strong Django background...",
    "computed": true,
    "computed_at": "2025-01-15T10:30:00Z"
  }
]
```

---

### GET `/api/v1/matching/scores/{id}/`

Retrieve a specific match score record.

**Auth:** Required

**Response `200`:** Full match score object.

---

### GET `/api/v1/matching/scores/my-jobs/`

Candidates: list AI-recommended jobs for the current user, ordered by ranking score (descending). Returns top 20 matches.

**Auth:** Required (candidate role)

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "candidate": { "id": "uuid", "full_name": "Ada Lovelace" },
    "job": {
      "id": "uuid",
      "title": "Senior Python Developer",
      "company_name": "Acme Corp",
      "location": "London, UK",
      "salary_min": 60000,
      "salary_max": 85000
    },
    "vector_score": 0.924,
    "ranking_score": 88.5,
    "llm_review": "Strong match based on Python expertise and system design experience.",
    "computed": true,
    "computed_at": "2025-01-15T10:30:00Z"
  }
]
```

---

### POST `/api/v1/matching/scores/trigger/`

Manually trigger matching computation for a specific candidate ↔ job pair. Queues `compute_job_match` async task.

**Auth:** Required (internal staff)

**Body:**
```json
{
  "candidate_id": "uuid",
  "job_id": "uuid"
}
```

**Response `200`:**
```json
{ "message": "Matching queued successfully." }
```

**Error `400`** — missing `candidate_id` or `job_id`.

---

### POST `/api/v1/matching/scores/trigger-llm/`

Trigger LLM narrative review for the top matches of a specific job. Queues `run_llm_review_for_top_matches` async task.

**Auth:** Required (internal staff)

**Body:**
```json
{ "job_id": "uuid" }
```

**Response `200`:**
```json
{ "message": "LLM review queued." }
```

**Error `400`** — missing `job_id`.

---

## Background Tasks

The following Celery tasks run automatically — they do not need manual invocation:

| Task                             | Trigger                                         | Description                                              |
|----------------------------------|-------------------------------------------------|----------------------------------------------------------|
| `generate_candidate_embedding`   | Candidate profile created or updated            | Generates and stores embedding vector for the candidate  |
| `generate_job_embedding`         | Job post created or updated                     | Generates and stores embedding vector for the job        |
| `compute_job_match`              | Application submitted, or profile updated       | Computes cosine similarity between candidate ↔ job       |
| `compute_matches_for_candidate`  | Candidate profile updated                       | Recomputes matches against all active jobs               |
| `run_llm_review_for_top_matches` | Manually triggered or after batch computation   | LLM review of top N matches for a job                    |
| `recompute_stale_matches`        | Celery Beat — every hour                        | Recomputes matches where embeddings have changed         |
