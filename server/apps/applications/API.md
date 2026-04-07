# Applications App — API Reference

Base path: `/api/v1/applications/`

Manages the full recruitment pipeline from application submission through to hiring decision.

**Pipeline stages (in order):**
`APPLIED → SCREENING → BACKGROUND → ASSESSMENT → VIDEO_INTRO → INTERVIEW → OFFER → HIRED / REJECTED`

> **Verification gate:** Advancing to `SCREENING` or `BACKGROUND` stage requires the candidate to have a verified `CandidateVerification` record. If missing, a background check is queued automatically and the stage advance is deferred (HTTP 202).

---

## Applications

### GET `/api/v1/applications/`

List applications.

**Auth:** Required
- Candidates: see only their own applications
- Internal staff (admin/recruiter/interviewer): see all applications

**Query params (internal staff only):**
- `?job_id=` — filter by job UUID
- `?stage=` — filter by pipeline stage

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "candidate": { "id": "uuid", "full_name": "Ada Lovelace", "email": "ada@example.com" },
    "job": { "id": "uuid", "title": "Senior Python Developer", "company_name": "Acme Corp" },
    "stage": "SCREENING",
    "status": "active",
    "resume_url": "https://cdn.example.com/resume.pdf",
    "cover_letter": "I am excited to apply...",
    "match_score": 87.5,
    "is_cleared": true,
    "stage_logs": [],
    "created_at": "2025-01-20T10:00:00Z",
    "updated_at": "2025-01-21T09:00:00Z"
  }
]
```

---

### POST `/api/v1/applications/`

Submit a new job application. Triggers `compute_job_match` async task to score candidate–job fit.

**Auth:** Required (candidate role)

**Body:**
```json
{
  "job": "uuid",
  "resume_url": "https://cdn.example.com/resume.pdf",
  "cover_letter": "I am excited to apply for this role because..."
}
```

**Response `201`:** Created application object.

**Error `400`** — candidate already applied to this job, or job is not accepting applications.

---

### GET `/api/v1/applications/{id}/`

Retrieve a specific application.

**Auth:** Required (candidate who applied, or internal staff)

**Response `200`:** Full application object including stage logs.

---

### PUT/PATCH `/api/v1/applications/{id}/`

Update application fields (admin use).

**Auth:** Required (internal staff)

**Response `200`:** Updated application object.

---

### DELETE `/api/v1/applications/{id}/`

Delete an application record.

**Auth:** Required (internal staff)

**Response `204`:** No content.

---

### POST `/api/v1/applications/{id}/advance/`

Advance an application to the next pipeline stage. Internal staff only.

**Auth:** Required (internal staff)

**Body:**
```json
{
  "next_stage": "SCREENING",
  "notes": "Strong technical background, proceed to screening."
}
```

`next_stage` choices: `SCREENING`, `BACKGROUND`, `ASSESSMENT`, `VIDEO_INTRO`, `INTERVIEW`, `OFFER`, `HIRED`, `REJECTED`

**Response `200`** — stage advanced immediately:
```json
{
  "message": "Stage advanced to 'SCREENING'.",
  "data": { "id": "uuid", "stage": "SCREENING", "..." }
}
```

**Response `202`** — background check queued, stage will advance asynchronously:
```json
{
  "status": "pending_verification",
  "message": "Background check has been queued. The application will advance automatically once verification completes.",
  "data": { "id": "uuid", "stage": "APPLIED", "..." }
}
```

**Response `422`** — candidate profile is missing required data:
```json
{
  "status": "profile_incomplete",
  "message": "Candidate must first complete their education and work experience before advancing to BACKGROUND."
}
```

**Error `400`** — invalid stage transition.

---

### GET `/api/v1/applications/{id}/verification/`

Return the candidate's `CandidateVerification` record alongside this application's `is_cleared` flag.

**Auth:** Required (internal staff)

**Response `200`:**
```json
{
  "application_id": "uuid",
  "is_cleared": true,
  "verification": {
    "overall_status": "verified",
    "education_status": "verified",
    "employment_status": "verified"
  }
}
```

---

### POST `/api/v1/applications/{id}/recheck-verification/`

Manually queue a background re-check for the candidate scoped to this application. The application stage advances automatically on success.

**Auth:** Required (internal staff)

**Body:**
```json
{ "force": false }
```

`force: true` re-runs even already-verified sub-checks.

**Response `200`:**
```json
{ "message": "Verification re-check queued.", "data": { "id": "uuid", "stage": "APPLIED" } }
```

---

### POST `/api/v1/applications/{id}/decide/`

Recruiter records an approve or reject decision. On `approved` decision + stage `HIRED`, triggers `initiate_onboarding` async task.

**Auth:** Required (recruiter or admin)

**Body:**
```json
{
  "decision": "approved",
  "notes": "Excellent technical skills and culture fit."
}
```

`decision` choices: `approved`, `rejected`

**Response `200`:**
```json
{
  "message": "Decision recorded.",
  "data": {
    "id": "uuid",
    "application": "uuid",
    "recruiter": "uuid",
    "decision": "approved",
    "notes": "Excellent technical skills...",
    "created_at": "2025-02-01T14:00:00Z"
  }
}
```

---

### POST `/api/v1/applications/{id}/withdraw/`

Candidate withdraws their own application. Sets `status = WITHDRAWN`.

**Auth:** Required (candidate role — own applications only)

**Body:** None

**Response `200`:**
```json
{ "message": "Application withdrawn." }
```

**Error `403`** — attempting to withdraw another candidate's application.

---

## Notification Types (Applications App)

| Notification type         | Trigger                                        |
|---------------------------|------------------------------------------------|
| `application_submitted`   | Candidate submits application                  |
| `stage_advanced`          | Application moves to a new pipeline stage      |
| `application_rejected`    | Recruiter records a rejected decision          |
| `offer_extended`          | Application advances to OFFER stage            |
| `hired`                   | Recruiter records an approved decision at OFFER|
