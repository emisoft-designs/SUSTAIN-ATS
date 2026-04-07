# Home App — API Reference

Base path: `/api/v1/home/`

Exposes a single aggregated statistics endpoint for the home/dashboard page. Results are Redis-cached for 5 minutes.

---

## Platform Statistics

### GET `/api/v1/home/stats/`

Return platform-wide KPIs aggregated across all apps. Useful for populating the home dashboard with a live overview of system activity.

**Auth:** Required

**Query params:**
- `?refresh=1` — bypass Redis cache and force a live recompute. Only honoured for `admin`, `super_admin`, and `board` roles; ignored for all others.

**Response `200`:**
```json
{
  "users": {
    "total_candidates": 980,
    "total_recruiters": 45,
    "total_interviewers": 12,
    "total_admins": 5,
    "active_users": 1020,
    "new_this_month": 42
  },
  "jobs": {
    "total_jobs": 120,
    "active_jobs": 32,
    "published_jobs": 28,
    "jobs_this_month": 8
  },
  "applications": {
    "total_applications": 3200,
    "active_applications": 1850,
    "hired_total": 280,
    "rejected_total": 420,
    "withdrawn_total": 90,
    "application_to_hire_ratio": 11.4,
    "by_stage": {
      "APPLIED": 500,
      "SCREENING": 400,
      "BACKGROUND": 300,
      "ASSESSMENT": 250,
      "VIDEO_INTRO": 180,
      "INTERVIEW": 120,
      "OFFER": 50,
      "HIRED": 280,
      "REJECTED": 420
    }
  },
  "interviews": {
    "total_processes": 580,
    "completed_processes": 340,
    "pending_assessments": 45,
    "scheduled_live_interviews": 22
  },
  "matching": {
    "total_match_scores": 8500,
    "computed_scores": 8200,
    "avg_ranking_score": 68.3,
    "llm_reviewed": 1200
  },
  "onboarding": {
    "total_processes": 280,
    "in_progress": 42,
    "completed": 225,
    "blocked": 13
  }
}
```

**Fields explained:**

| Field                        | Description                                                                 |
|------------------------------|-----------------------------------------------------------------------------|
| `users.total_candidates`     | All registered users with `role = candidate`                                |
| `users.total_recruiters`     | All registered users with `role = recruiter`                                |
| `jobs.active_jobs`           | Jobs where `is_active = true`                                               |
| `jobs.published_jobs`        | Jobs where `is_published = true`                                            |
| `applications.application_to_hire_ratio` | `total_hired / total_applications × 100` (as a percentage)    |
| `applications.by_stage`      | Count of applications at each pipeline stage                                |
| `matching.avg_ranking_score` | Average AI ranking score across all computed match records                  |
| `onboarding.blocked`         | Onboarding processes with at least one blocked task                         |

**Error `500`:**
```json
{ "error": "Failed to retrieve platform statistics." }
```
