# Analytics App — API Reference

Base path: `/api/v1/analytics/`

Provides system health monitoring, hiring metrics, audit logs, workforce analytics, diversity metrics, financial impact analysis, recruiter performance, and board-level reporting. All endpoints require authentication; most require internal staff privileges.

Responses are Redis-cached (durations noted per endpoint) to reduce database load.

---

## Dashboard Endpoints

### GET `/api/v1/analytics/admin/stats/`

Live platform statistics for the Admin dashboard. Cached 1 minute.

**Auth:** Required (internal staff)

**Response `200`:**
```json
{
  "total_users": 1420,
  "total_candidates": 980,
  "total_recruiters": 45,
  "active_jobs": 32,
  "total_applications": 3200,
  "hired_this_month": 12,
  "pending_verifications": 8
}
```

---

### GET `/api/v1/analytics/recruiter-dashboard/`

Recruiter's own job and application statistics.

**Auth:** Required (recruiter or admin)

**Response `200`:**
```json
{
  "open_jobs": 5,
  "total_jobs": 12,
  "total_applicants": 240,
  "by_stage": {
    "APPLIED": 80,
    "SCREENING": 60,
    "BACKGROUND": 40,
    "ASSESSMENT": 30,
    "VIDEO_INTRO": 15,
    "INTERVIEW": 10,
    "OFFER": 3,
    "HIRED": 2,
    "REJECTED": 0
  },
  "avg_match_score": 74.3
}
```

---

### GET `/api/v1/analytics/candidate-dashboard/`

Candidate's own application statistics.

**Auth:** Required

**Response `200`:**
```json
{
  "total_applications": 8,
  "active": 5,
  "by_stage": {
    "APPLIED": 2,
    "SCREENING": 2,
    "INTERVIEW": 1,
    "HIRED": 0,
    "REJECTED": 3
  }
}
```

---

### GET `/api/v1/analytics/recruitment-funnel/`

Recruitment pipeline stage counts across all jobs or filtered by a specific job.

**Auth:** Required (internal staff)

**Query params:**
- `?job_id=` — filter to a specific job (optional)

**Response `200`:**
```json
{
  "total": 3200,
  "by_stage": {
    "APPLIED": 1200,
    "SCREENING": 800,
    "BACKGROUND": 500,
    "ASSESSMENT": 300,
    "VIDEO_INTRO": 200,
    "INTERVIEW": 120,
    "OFFER": 50,
    "HIRED": 30,
    "REJECTED": 0
  }
}
```

---

## System Health

### GET `/api/v1/analytics/system-health/`

Current platform service health snapshot. Cached 1 minute.

**Auth:** Required (internal staff)

**Response `200`:**
```json
{
  "status": "healthy",
  "database": "ok",
  "redis": "ok",
  "celery": "ok",
  "supabase": "ok",
  "checked_at": "2025-01-20T09:00:00Z"
}
```

---

### GET `/api/v1/analytics/system-health/history/`

Last N health snapshots for trend charting.

**Auth:** Required (internal staff)

**Query params:**
- `?limit=20` — number of snapshots to return (max 100, default 20)

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "status": "healthy",
    "database": "ok",
    "redis": "ok",
    "celery": "ok",
    "created_at": "2025-01-20T09:00:00Z"
  }
]
```

---

## Platform Statistics History

### GET `/api/v1/analytics/platform/`

Last N daily platform snapshots for trend charts.

**Auth:** Required (internal staff)

**Query params:**
- `?days=30` — number of days of history (max 365, default 30)

**Response `200`:**
```json
[
  {
    "snapshot_date": "2025-01-19",
    "total_candidates": 970,
    "total_recruiters": 44,
    "total_jobs": 50,
    "total_applications": 3150,
    "hired_to_date": 280
  }
]
```

---

## Funnel & Matching Analytics

### GET `/api/v1/analytics/funnel/`

Recruitment pipeline funnel analytics with stage-to-stage conversion rates. Cached 5 minutes.

**Auth:** Required (internal staff)

**Query params:**
- `?job_id=` — filter to a specific job (optional)

**Response `200`:**
```json
{
  "job_id": null,
  "total": 3200,
  "stages": [
    { "stage": "APPLIED",     "count": 1200, "conversion_rate": null },
    { "stage": "SCREENING",   "count": 800,  "conversion_rate": 66.7 },
    { "stage": "BACKGROUND",  "count": 500,  "conversion_rate": 62.5 },
    { "stage": "ASSESSMENT",  "count": 300,  "conversion_rate": 60.0 },
    { "stage": "VIDEO_INTRO", "count": 200,  "conversion_rate": 66.7 },
    { "stage": "INTERVIEW",   "count": 120,  "conversion_rate": 60.0 },
    { "stage": "OFFER",       "count": 50,   "conversion_rate": 41.7 },
    { "stage": "HIRED",       "count": 30,   "conversion_rate": 60.0 }
  ]
}
```

---

### GET `/api/v1/analytics/matching/`

AI matching quality statistics. Cached 5 minutes.

**Auth:** Required (internal staff)

**Response `200`:**
```json
{
  "total_match_scores": 8500,
  "computed": 8200,
  "avg_vector_score": 0.74,
  "avg_ranking_score": 68.3,
  "llm_reviewed": 1200,
  "top_match_threshold": 80
}
```

---

## Audit Logs

### GET `/api/v1/analytics/audit-logs/`

Paginated list of audit log entries. Internal staff only.

**Auth:** Required (internal staff)

**Query params:**
- `?category=` — `user`, `job`, `application`, `system`, etc.
- `?actor_id=` — filter by actor UUID
- `?resource_type=` — e.g., `JobPost`, `Application`, `Account`
- `?action=` — partial match on action string
- `?date_from=YYYY-MM-DD`
- `?date_to=YYYY-MM-DD`

**Response `200`:**
```json
{
  "count": 450,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": "uuid",
      "actor": { "id": "uuid", "email": "admin@acme.com" },
      "action": "verification.manual_override",
      "category": "user",
      "resource_type": "CandidateVerification",
      "resource_id": "uuid",
      "details": { "sub_check": "education", "new_status": "verified" },
      "created_at": "2025-01-20T09:00:00Z"
    }
  ]
}
```

---

### GET `/api/v1/analytics/audit-logs/{id}/`

Retrieve a specific audit log entry.

**Auth:** Required (internal staff)

---

## Hiring Metrics (Board)

### GET `/api/v1/analytics/hiring-metrics/`

Board-level hiring performance metrics for the last N months. Cached 5 minutes.

**Auth:** Required (internal staff)

**Query params:**
- `?months=6` — lookback period in months (max 24, default 6)

**Response `200`:**
```json
{
  "period_months": 6,
  "total_hired": 72,
  "avg_time_to_hire_days": 18.4,
  "offer_acceptance_rate": 84.7,
  "by_month": [
    { "month": "2024-08", "hired": 10, "avg_days": 16 },
    { "month": "2024-09", "hired": 14, "avg_days": 19 }
  ]
}
```

---

### GET `/api/v1/analytics/hiring-metrics-snapshots/`

Raw monthly hiring metrics snapshots for advanced querying (paginated).

**Auth:** Required (internal staff)

---

### GET `/api/v1/analytics/hiring-metrics-snapshots/{id}/`

Retrieve a specific monthly snapshot.

**Auth:** Required (internal staff)

---

## Workforce Insights (Board)

### GET `/api/v1/analytics/workforce/`

Headcount, department, level, and location breakdown. Cached 1 hour.

**Auth:** Required (internal staff)

**Response `200`:**
```json
{
  "total_employees": 380,
  "by_department": { "Engineering": 120, "Sales": 80, "Product": 60 },
  "by_level": { "junior": 120, "mid": 150, "senior": 80, "lead": 30 },
  "by_location": { "London": 180, "Manchester": 90, "Remote": 110 }
}
```

---

## Diversity Metrics (Board)

### GET `/api/v1/analytics/diversity/`

Anonymised D&I pipeline metrics. Cached 1 hour.

**Auth:** Required (internal staff)

**Response `200`:**
```json
{
  "pipeline_diversity": {
    "APPLIED":    { "disclosed": 800, "undisclosed": 400 },
    "HIRED":      { "disclosed": 22,  "undisclosed": 8   }
  },
  "representation_index": 72.4
}
```

---

## Financial Impact (Board)

### GET `/api/v1/analytics/financial-impact/`

Aggregated recruitment cost and ROI metrics. Cached 1 hour.

**Auth:** Required (internal staff)

**Query params:**
- `?months=6` — lookback period (max 24, default 6)

**Response `200`:**
```json
{
  "total_recruitment_cost": 145000.00,
  "cost_per_hire": 2013.89,
  "roi_percentage": 340.2,
  "by_month": [
    { "month": "2024-08", "cost": 22000.00, "hires": 10 }
  ]
}
```

---

### GET `/api/v1/analytics/financial-periods/`

CRUD for monthly financial period data.

**Auth:** Required (internal staff)

---

### POST `/api/v1/analytics/financial-periods/`

Create a new financial period entry (invalidates financial impact cache).

**Auth:** Required (internal staff)

**Body:**
```json
{
  "period": "2025-01",
  "total_spend": 24000.00,
  "headcount_target": 8,
  "notes": "Q1 recruitment budget"
}
```

**Response `201`:** Created financial period object.

---

### GET/PUT/PATCH/DELETE `/api/v1/analytics/financial-periods/{id}/`

Retrieve, update, or delete a financial period.

**Auth:** Required (internal staff)

---

## Recruiter Performance (Board)

### GET `/api/v1/analytics/recruiter-performance/`

Recruiter leaderboard for the Board dashboard. Cached 1 hour.

**Auth:** Required (internal staff)

**Query params:**
- `?year=2025` — year (default: current year)
- `?month=1` — month (default: current month)

**Response `200`:**
```json
[
  {
    "recruiter": { "id": "uuid", "full_name": "John Doe" },
    "total_hires": 8,
    "avg_time_to_hire_days": 15.2,
    "offer_acceptance_rate": 87.5,
    "active_jobs": 4
  }
]
```

---

### GET `/api/v1/analytics/hiring-metrics-snapshots/`

Raw monthly recruiter performance snapshots (paginated).

**Auth:** Required (internal staff)

---

## Board Reports

### GET `/api/v1/analytics/board-reports/`

List board reports.

**Auth:** Required (internal staff)

**Query params:**
- `?status=` — `pending`, `generating`, `ready`, `failed`
- `?report_type=` — filter by report type

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "title": "Q1 2025 Hiring Report",
    "report_type": "hiring",
    "period": "2025-Q1",
    "status": "ready",
    "requested_by": { "id": "uuid", "full_name": "Board Member" },
    "file_url": "https://storage.example.com/reports/q1-2025.pdf",
    "created_at": "2025-01-20T09:00:00Z"
  }
]
```

---

### GET `/api/v1/analytics/board-reports/{id}/`

Retrieve a specific board report.

**Auth:** Required (internal staff)

---

### POST `/api/v1/analytics/board-reports/generate/`

Queue a new board report for async generation. A notification is sent when ready.

**Auth:** Required (internal staff)

**Body:**
```json
{
  "title": "Q1 2025 Hiring Report",
  "period": "2025-Q1",
  "report_type": "hiring"
}
```

`report_type` choices: `hiring`, `workforce`, `diversity`, `financial`, `full`

**Response `202`:**
```json
{
  "message": "Report generation queued. You will be notified when ready.",
  "data": { "id": "uuid", "status": "generating" }
}
```

---

### DELETE `/api/v1/analytics/board-reports/{id}/`

Delete a board report (cannot delete while status is `generating`).

**Auth:** Required (internal staff)

**Response `204`:** No content.

**Error `400`** — report is currently being generated.
