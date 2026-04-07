# Jobs App — API Reference

Base path: `/api/v1/jobs/`

Public listing (GET) is available to unauthenticated users. All write operations require authentication with recruiter or admin role.

---

## Job Posts

### GET `/api/v1/jobs/`

List job posts. Supports filtering, full-text search, and ordering.

**Auth:** None (public) / Optional
- Unauthenticated: active + published jobs only (summary serializer)
- Candidates: active + published jobs (full details)
- Recruiters: only their own posted jobs
- Admin / Super Admin / Interviewer / Board: all jobs

**Query params:**
- `?search=` — full-text across `title`, `company_name`, `location`, `description`
- `?ordering=` — `created_at`, `-created_at`, `deadline`, `salary_min`, `salary_max`
- `?is_active=true|false`
- `?is_published=true|false`
- `?location=` — filter by location
- `?employment_type=` — `full_time`, `part_time`, `contract`, `internship`
- `?salary_min=`, `?salary_max=` — salary range filters

**Response `200`:**
```json
{
  "count": 45,
  "next": "https://api.example.com/api/v1/jobs/?page=2",
  "previous": null,
  "results": [
    {
      "id": "uuid",
      "title": "Senior Python Developer",
      "company_name": "Acme Corp",
      "location": "London, UK",
      "employment_type": "full_time",
      "salary_min": 60000,
      "salary_max": 85000,
      "deadline": "2025-06-30",
      "is_published": true,
      "is_active": true,
      "created_at": "2025-01-15T09:00:00Z"
    }
  ]
}
```

---

### POST `/api/v1/jobs/`

Create a new job posting.

**Auth:** Required (recruiter or admin)

**Body:**
```json
{
  "title": "Senior Python Developer",
  "description": "We are looking for an experienced Python developer...",
  "company_name": "Acme Corp",
  "location": "London, UK",
  "employment_type": "full_time",
  "salary_min": 60000,
  "salary_max": 85000,
  "deadline": "2025-06-30",
  "requirements": ["5+ years Python", "Django experience", "PostgreSQL"],
  "benefits": ["Remote working", "25 days holiday"]
}
```

**Response `201`:** Created job post object.

---

### GET `/api/v1/jobs/{id}/`

Retrieve full details of a specific job post.

**Auth:** None (public)

**Response `200`:**
```json
{
  "id": "uuid",
  "title": "Senior Python Developer",
  "description": "We are looking for...",
  "company_name": "Acme Corp",
  "location": "London, UK",
  "employment_type": "full_time",
  "salary_min": 60000,
  "salary_max": 85000,
  "deadline": "2025-06-30",
  "requirements": ["5+ years Python"],
  "benefits": ["Remote working"],
  "recruiter": { "id": "uuid", "full_name": "John Doe" },
  "is_published": true,
  "is_active": true,
  "created_at": "2025-01-15T09:00:00Z",
  "updated_at": "2025-01-15T09:00:00Z"
}
```

---

### PUT/PATCH `/api/v1/jobs/{id}/`

Update a job post.

**Auth:** Required (recruiter who posted it, or admin)

**Body (PATCH — all optional):**
```json
{
  "title": "Lead Python Developer",
  "salary_max": 90000,
  "deadline": "2025-07-31"
}
```

**Response `200`:** Updated job post object.

---

### DELETE `/api/v1/jobs/{id}/`

Delete a job post permanently.

**Auth:** Required (recruiter who posted it, or admin)

**Response `204`:** No content.

---

### POST `/api/v1/jobs/{id}/publish/`

Publish a draft job post to make it visible to candidates. Sends `new_job_posted` notification to all active candidates.

**Auth:** Required (recruiter or admin)

**Body:** None

**Response `200`:**
```json
{ "message": "'Senior Python Developer' is now published." }
```

---

### POST `/api/v1/jobs/{id}/unpublish/`

Unpublish a job post, hiding it from candidates.

**Auth:** Required (recruiter or admin)

**Body:** None

**Response `200`:**
```json
{ "message": "'Senior Python Developer' has been unpublished." }
```

---

### GET `/api/v1/jobs/{id}/pipeline/`

Return the full recruitment pipeline for this job: application counts per stage.

**Auth:** Required (recruiter or admin)

**Response `200`:**
```json
{
  "job_id": "uuid",
  "title": "Senior Python Developer",
  "total_applications": 42,
  "by_stage": {
    "APPLIED": 20,
    "SCREENING": 10,
    "BACKGROUND": 5,
    "ASSESSMENT": 4,
    "VIDEO_INTRO": 2,
    "INTERVIEW": 1,
    "OFFER": 0,
    "HIRED": 0,
    "REJECTED": 0
  }
}
```

---

### GET `/api/v1/jobs/{id}/recommended_candidates/`

Return top AI-matched candidates for this job ordered by ranking score. Uses pgvector similarity + LLM reranking.

**Auth:** Required (recruiter or admin)

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "candidate": { "id": "uuid", "full_name": "Ada Lovelace" },
    "job": { "id": "uuid", "title": "Senior Python Developer" },
    "vector_score": 0.92,
    "ranking_score": 88.5,
    "llm_review": "Strong match — 7 years Python, Django expertise...",
    "computed": true,
    "computed_at": "2025-01-15T10:00:00Z"
  }
]
```

---

## Notification Types (Jobs App)

| Notification type  | Trigger                                    |
|--------------------|--------------------------------------------|
| `new_job_posted`   | Job published — sent to all active candidates |
