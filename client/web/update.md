# SUSTAIN ATS — Frontend Update Notes

## Bugs Fixed

### `applications.tsx` — TypeScript build error (line 71)

**Error:**
```
Element implicitly has an 'any' type because expression of type 'string'
can't be used to index type 'Record<ApplicationStage, ApplicationStage | null>'.
```

**Root cause:**  
`Application.stage` is typed as `ApplicationStage | string` (a union with `string`) so TypeScript
cannot narrow it to the exact enum literal needed to index `NEXT_STAGE`, which is typed as
`Record<ApplicationStage, ApplicationStage | null>`.

**Fix applied in `applications.tsx`:**
```ts
// Before (line 71):
const nextStage = NEXT_STAGE[app.stage]

// After:
const nextStage = NEXT_STAGE[app.stage as ApplicationStage] ?? null
```

The `as ApplicationStage` cast is safe because `app.stage` is always one of the nine
`ApplicationStage` literals at runtime — the union with `string` exists only because the backend
serializer typing is defensive. The `?? null` guard handles any unknown value gracefully.

---

## New Features

### 1. Job-scoped Applications (Recruiter view)

Recruiters now see only applications for jobs **they** posted.
There are two entry points:

| Entry point | What it shows |
|---|---|
| **Candidates page** (`candidates.tsx`) | All candidates who applied to any of the recruiter's job posts |
| **Job Details dialog** → Applications tab | Applications for a specific job post only |

Both views are access-controlled server-side — a recruiter cannot see another recruiter's data.

---

### 2. Tabbed Job Details Dialog (`jobs.tsx`)

Clicking "Details" on a job card now opens a full-featured dialog with three tabs:

#### Tab 1 — Applications
- Lists all applications for this specific job post
- Filterable by pipeline stage
- Inline Approve / Shortlist / Reject actions per application

#### Tab 2 — Search Candidates
- Searches for top-10 AI-matched candidates scoped to this job
- Live search (fires after 2+ characters)
- Multi-select support: select multiple candidates and click **Suggest to Pipeline**
- Suggested candidates receive priority ordering in the interview queue (sorted by match score within the priority group)
- A badge shows candidates already in the queue

#### Tab 3 — Recommended (by Interviewers)
- Shows candidates that interviewers have recommended after passing the full pipeline
- Recruiter can add screening notes, then **Approve** or **Reject** each
- Approving triggers a chat room creation (server-side) — a **Message** button appears immediately
- Pending / Approved / Rejected badges reflect current status

---

### 3. Messaging Access Control

Recruiters may message:

| Target | When allowed |
|---|---|
| **Interviewer-recommended candidate** | Only after the recruiter **approves** the recommendation |
| **Interviewers** | Any time, any stage |
| **Admin** | Any time, any stage |

The "Message" button in the Recommended tab only renders once `recruiter_approved === true`.
Messaging a candidate from the general Candidates page is **not permitted** — the Message
button in `candidates.tsx` links to `/recruiter/messages` (the existing room list) rather than
creating a new room.

---

### 4. Candidate Priority Suggestion

From the Search Candidates tab in the Job Details dialog, a recruiter can:

1. Search for candidates (AI-ranked top 10 for this job)
2. Select one or more with checkboxes
3. Click **Suggest to Pipeline** to elevate them in the interview queue

Suggested candidates gain **priority ordering** — they appear at the top of the interviewer's
application list, sorted by AI match score within the priority group. Regular (non-suggested)
applications follow below them.

---

## New Files Delivered

| File | Purpose |
|---|---|
| `applications.tsx` | Bug fix: `app.stage as ApplicationStage` cast |
| `jobs.tsx` | Tabbed Job Details dialog (Applications / Search / Recommended) |
| `services/recruiter-jobs.service.ts` | API service for all new recruiter-job endpoints |
| `hooks/use-recruiter-jobs.ts` | TanStack Query hooks for all new features |
| `UPDATE.md` | This document |

---

## Required Backend API Endpoints

The following endpoints **must be implemented / exposed** for the new frontend features to work.
All endpoints are scoped to the authenticated recruiter's own data (server enforces ownership).

### Job-scoped Applications

```
GET  /api/v1/jobs/{id}/applications/
     → PaginatedResponse<Application>
     Query params: stage, status, search, ordering, page, page_size
     Auth: recruiter (own jobs only), admin

GET  /api/v1/jobs/{id}/applications/{app_id}/
     → Application
     Auth: recruiter (own jobs only), admin

POST /api/v1/jobs/{id}/applications/{app_id}/decide/
     Body: { decision: "approved" | "rejected" | "shortlisted", notes?: string }
     → { message: string, data: Application }
     Auth: recruiter (own jobs only), admin
```

### Candidate Search (job-scoped, top-10)

```
GET  /api/v1/jobs/{id}/search-candidates/?q=<string>
     → CandidateSearchResult[]   (max 10)
     Fields: { candidate: CandidateProfileSummary, match_score: JobMatchScore, is_suggested: bool }
     Auth: recruiter (own jobs only), admin

     Implementation note:
       - Query the matching scores (pre-computed) for this job_id
       - Apply keyword filter over candidate full_name, headline, skills
       - Return top 10 by ranking_score
       - is_suggested = true if candidate is already in the priority queue for this job
```

### Interviewer Recommendations

```
GET  /api/v1/jobs/{id}/interviewer-recommendations/
     → InterviewerRecommendation[]
     Auth: recruiter (own jobs only), admin

     Model fields required:
       id, job, candidate (UUID), candidate_name, candidate_email,
       candidate_headline, candidate_avatar_url, interview_score, final_score,
       recommendation_notes, recommended_by (UUID), recommended_by_name,
       recommended_at, recruiter_approved (bool | null), recruiter_notes,
       approved_at, chat_room_id (UUID | null)

POST /api/v1/jobs/{id}/interviewer-recommendations/{candidate_id}/approve/
     Body: { notes?: string }
     → InterviewerRecommendation (with chat_room_id populated)
     Side effect: create (or return existing) ChatRoom between recruiter and candidate
     Auth: recruiter (own jobs only)

POST /api/v1/jobs/{id}/interviewer-recommendations/{candidate_id}/reject/
     Body: { notes?: string }
     → InterviewerRecommendation (recruiter_approved = false)
     Auth: recruiter (own jobs only)
```

### Candidate Priority Suggestion

```
POST /api/v1/jobs/{id}/suggest-candidates/
     Body: { candidate_ids: string[], notes?: string }
     → { message: string, queued: number, already_queued: string[] }
     Auth: recruiter (own jobs only), admin

     Implementation note:
       - For each candidate_id, create a "priority suggestion" record for this job
       - The application pipeline must read these records and surface priority-suggested
         applications at the top of the interviewer queue, ordered by match_score desc
       - already_queued: IDs that were already in the queue (idempotent endpoint)
```

### Suggested Model: `PrioritySuggestion`

```python
class PrioritySuggestion(models.Model):
    job         = models.ForeignKey(JobPost, on_delete=models.CASCADE, related_name='suggestions')
    candidate   = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE)
    suggested_by = models.ForeignKey(User, on_delete=models.SET_NULL, null=True)
    notes       = models.TextField(blank=True)
    created_at  = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('job', 'candidate')
```

Application list ordering for interviewers:

```python
# In the applications queryset for interviewers:
from django.db.models import Case, When, Value, BooleanField

qs = Application.objects.filter(job=job).annotate(
    is_priority=Case(
        When(
            candidate__in=PrioritySuggestion.objects.filter(job=job).values('candidate'),
            then=Value(True)
        ),
        default=Value(False),
        output_field=BooleanField(),
    )
).order_by('-is_priority', '-match_score')
```

### Suggested Model: `InterviewerRecommendation`

```python
class InterviewerRecommendation(models.Model):
    job                = models.ForeignKey(JobPost, on_delete=models.CASCADE, related_name='interviewer_recommendations')
    candidate          = models.ForeignKey(CandidateProfile, on_delete=models.CASCADE)
    recommended_by     = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='recommendations_given')
    interview_score    = models.FloatField(default=0)
    final_score        = models.FloatField(default=0)
    recommendation_notes = models.TextField(blank=True)
    recommended_at     = models.DateTimeField(auto_now_add=True)

    # Recruiter screening fields
    recruiter_approved = models.BooleanField(null=True, default=None)  # None = pending
    recruiter_notes    = models.TextField(blank=True)
    approved_at        = models.DateTimeField(null=True, blank=True)

    # Chat linkage (populated on approval)
    chat_room          = models.ForeignKey('chat.ChatRoom', null=True, blank=True, on_delete=models.SET_NULL)

    class Meta:
        unique_together = ('job', 'candidate')
```

---

## Query Key Additions

The following keys are used in `use-recruiter-jobs.ts` and are **not** currently in the base
`QUERY_KEYS` constant. Either add them to `constants/query-keys.ts` or leave them in
`use-recruiter-jobs.ts` (current approach):

```ts
RECRUITER_JOB_KEYS = {
  jobApplications:          (jobId, params?) => ["jobs", jobId, "applications", params],
  jobApplication:           (jobId, appId)   => ["jobs", jobId, "applications", appId],
  jobCandidateSearch:       (jobId, query)   => ["jobs", jobId, "candidateSearch", query],
  interviewerRecommendations: (jobId)        => ["jobs", jobId, "interviewerRecommendations"],
}
```

---

## Messaging Architecture Summary

```
Recruiter ←→ Interviewer   : Always allowed (ChatRoom type: recruiter_interviewer)
Recruiter ←→ Admin         : Always allowed (ChatRoom type: recruiter_admin)
Recruiter ←→ Candidate     : Only after InterviewerRecommendation.recruiter_approved = True
                             Chat room created server-side on /approve/ endpoint
Candidate ←→ Anyone        : Not directly — candidates receive messages; respond via candidate portal
```

The existing `ChatRoom` model (`candidate`, `recruiter`, `application` fields) should be extended
or a new polymorphic room type added to accommodate recruiter↔interviewer and recruiter↔admin rooms.
The simplest approach: add a `room_type` field and make `candidate` / `recruiter` nullable.