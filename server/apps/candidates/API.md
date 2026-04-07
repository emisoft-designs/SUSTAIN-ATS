# Candidates App — API Reference

Base path: `/api/v1/candidates/`

All endpoints require authentication (JWT via `Authorization: Bearer <token>` header or `access_token` httpOnly cookie) unless stated otherwise.

---

## Candidate Profiles

### GET `/api/v1/candidates/profiles/`

List candidate profiles.

**Auth:** Required
- Candidates: returns only their own profile
- Internal staff (admin/recruiter/interviewer): returns all profiles

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "user": "uuid",
    "headline": "Senior Software Engineer",
    "bio": "Experienced developer...",
    "location": "London, UK",
    "availability": "immediate",
    "verification_status": "verified",
    "skills": [],
    "experiences": [],
    "education": [],
    "projects": [],
    "certifications": [],
    "languages": [],
    "videos": []
  }
]
```

---

### POST `/api/v1/candidates/profiles/`

Create a candidate profile for the authenticated user. Triggers `generate_candidate_embedding` async task.

**Auth:** Required (candidate role)

**Body:**
```json
{
  "headline": "Software Engineer",
  "bio": "5 years of backend experience...",
  "location": "Manchester, UK",
  "availability": "2_weeks"
}
```

**Response `201`:** Full profile object.

---

### GET `/api/v1/candidates/profiles/{id}/`

Retrieve a specific candidate profile by UUID.

**Auth:** Required

**Response `200`:** Full profile object including all nested relations.

---

### PUT/PATCH `/api/v1/candidates/profiles/{id}/`

Update a candidate profile. Triggers `generate_candidate_embedding` and `compute_matches_for_candidate` async tasks.

**Auth:** Required (owner or admin)

**Body (PATCH — all optional):**
```json
{
  "headline": "Lead Engineer",
  "bio": "Updated bio...",
  "location": "Edinburgh, UK",
  "availability": "immediate"
}
```

**Response `200`:** Updated profile object.

---

### DELETE `/api/v1/candidates/profiles/{id}/`

Delete a candidate profile.

**Auth:** Required (owner or admin)

**Response `204`:** No content.

---

### GET/PUT/PATCH `/api/v1/candidates/profiles/me/`

Retrieve or update the current candidate's own profile.

**Auth:** Required

**GET Response `200`:** Full profile object.

**PATCH Body (all optional):**
```json
{ "headline": "Updated Title", "bio": "New bio", "location": "Bristol, UK" }
```

**PATCH Response `200`:**
```json
{ "message": "Profile updated.", "data": { "id": "uuid", "headline": "Updated Title", "..." } }
```

---

## Skills

### GET `/api/v1/candidates/skills/`

List skills attached to the current candidate's profile.

**Auth:** Required (candidate role)

**Response `200`:**
```json
[
  { "id": "uuid", "skill": { "id": "uuid", "name": "Python" }, "proficiency": "expert", "years": 5 }
]
```

---

### POST `/api/v1/candidates/skills/`

Add a skill to the current candidate's profile.

**Auth:** Required (candidate role)

**Body:**
```json
{ "skill": "uuid", "proficiency": "intermediate", "years": 2 }
```

**Response `201`:** Created skill object.

---

### GET/PUT/PATCH/DELETE `/api/v1/candidates/skills/{id}/`

Retrieve, update, or delete a specific skill. Own entries only.

**Auth:** Required (candidate role)

---

## Work Experience

### GET `/api/v1/candidates/experience/`

List the current candidate's work experience entries.

**Auth:** Required (candidate role)

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "job_title": "Software Engineer",
    "company": "Acme Ltd",
    "location": "London",
    "start_date": "2020-01-01",
    "end_date": null,
    "is_current": true,
    "description": "Worked on..."
  }
]
```

---

### POST `/api/v1/candidates/experience/`

Add a work experience entry.

**Auth:** Required (candidate role)

**Body:**
```json
{
  "job_title": "Software Engineer",
  "company": "Acme Ltd",
  "location": "London",
  "start_date": "2020-01-01",
  "is_current": true,
  "description": "Worked on backend services..."
}
```

**Response `201`:** Created experience object.

---

### GET/PUT/PATCH/DELETE `/api/v1/candidates/experience/{id}/`

Retrieve, update, or delete a work experience entry. Own entries only.

**Auth:** Required (candidate role)

---

## Education

### GET `/api/v1/candidates/education/`

List the current candidate's education entries.

**Auth:** Required (candidate role)

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "institution": "University of London",
    "degree": "BSc Computer Science",
    "field_of_study": "Computer Science",
    "start_year": 2015,
    "end_year": 2019,
    "grade": "First Class"
  }
]
```

---

### POST `/api/v1/candidates/education/`

Add an education entry.

**Auth:** Required (candidate role)

**Body:**
```json
{
  "institution": "University of London",
  "degree": "BSc",
  "field_of_study": "Computer Science",
  "start_year": 2015,
  "end_year": 2019
}
```

**Response `201`:** Created education object.

---

### GET/PUT/PATCH/DELETE `/api/v1/candidates/education/{id}/`

Retrieve, update, or delete an education entry. Own entries only.

**Auth:** Required (candidate role)

---

## Projects

### GET `/api/v1/candidates/projects/`

List the current candidate's projects.

**Auth:** Required (candidate role)

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "title": "E-Commerce Platform",
    "description": "Built a scalable...",
    "url": "https://github.com/example/project",
    "start_date": "2022-01-01",
    "end_date": "2022-06-01"
  }
]
```

---

### POST `/api/v1/candidates/projects/`

Add a project.

**Auth:** Required (candidate role)

**Body:**
```json
{
  "title": "E-Commerce Platform",
  "description": "Built a scalable multi-tenant store...",
  "url": "https://github.com/example/project",
  "start_date": "2022-01-01"
}
```

**Response `201`:** Created project object.

---

### GET/PUT/PATCH/DELETE `/api/v1/candidates/projects/{id}/`

Retrieve, update, or delete a project. Own entries only.

**Auth:** Required (candidate role)

---

## Certifications

### GET `/api/v1/candidates/certifications/`

List the current candidate's certifications.

**Auth:** Required (candidate role)

---

### POST `/api/v1/candidates/certifications/`

Add a certification.

**Auth:** Required (candidate role)

**Body:**
```json
{
  "name": "AWS Certified Developer",
  "issuing_org": "Amazon Web Services",
  "issue_date": "2023-03-01",
  "expiry_date": "2026-03-01",
  "credential_url": "https://aws.amazon.com/verification/abc123"
}
```

**Response `201`:** Created certification object.

---

### GET/PUT/PATCH/DELETE `/api/v1/candidates/certifications/{id}/`

Retrieve, update, or delete a certification. Own entries only.

**Auth:** Required (candidate role)

---

## Languages

### GET `/api/v1/candidates/languages/`

List languages spoken by the current candidate.

**Auth:** Required (candidate role)

**Response `200`:**
```json
[
  { "id": "uuid", "language": "English", "proficiency": "native" }
]
```

---

### POST `/api/v1/candidates/languages/`

Add a language.

**Auth:** Required (candidate role)

**Body:**
```json
{ "language": "French", "proficiency": "fluent" }
```

**Response `201`:** Created language object.

---

### GET/PUT/PATCH/DELETE `/api/v1/candidates/languages/{id}/`

Retrieve, update, or delete a language entry. Own entries only.

**Auth:** Required (candidate role)

---

## Videos

### GET `/api/v1/candidates/videos/`

List candidate videos.

**Auth:** Required
- Candidates: own videos only
- Internal staff: all videos

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "title": "Self Introduction",
    "video_url": "https://cdn.example.com/video.mp4",
    "video_type": "intro",
    "ai_score": 82,
    "created_at": "2025-01-01T10:00:00Z"
  }
]
```

---

### POST `/api/v1/candidates/videos/`

Upload a video reference. Triggers `review_candidate_video` AI review task asynchronously.

**Auth:** Required (candidate role)

**Body:**
```json
{
  "title": "Self Introduction",
  "video_url": "https://cdn.example.com/intro.mp4",
  "video_type": "intro"
}
```

**Response `201`:** Created video object.

---

### GET/PUT/PATCH/DELETE `/api/v1/candidates/videos/{id}/`

Retrieve, update, or delete a video.

**Auth:** Required

---

## Verification (Internal Staff)

### GET `/api/v1/candidates/verifications/`

List all candidate verification records.

**Auth:** Required (admin/recruiter/interviewer — internal staff)

**Query params:**
- `?status=` — filter by `overall_status`: `pending`, `verified`, `failed`, `manual_review`
- `?candidate_id=` — filter by candidate UUID

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "candidate": "uuid",
    "overall_status": "verified",
    "education_status": "verified",
    "employment_status": "verified",
    "education_verified_at": "2025-01-10T09:00:00Z",
    "employment_verified_at": "2025-01-10T09:30:00Z",
    "check_logs": []
  }
]
```

---

### GET `/api/v1/candidates/verifications/{id}/`

Retrieve a specific verification record.

**Auth:** Required (internal staff)

---

### POST `/api/v1/candidates/verifications/{id}/recheck/`

Queue a full background re-check for this candidate.

**Auth:** Required (internal staff)

**Body:**
```json
{ "force": false }
```

`force: true` re-runs even already-verified sub-checks.

**Response `200`:**
```json
{ "message": "Re-check queued for Ada Lovelace.", "data": { "..." } }
```

---

### POST `/api/v1/candidates/verifications/{id}/override/`

Manually set a sub-check result without running the automated check. Writes to the audit log.

**Auth:** Required (admin or super_admin only)

**Body:**
```json
{
  "sub_check": "education",
  "status": "verified",
  "notes": "Degree certificate physically verified by HR"
}
```

`sub_check` choices: `education`, `employment`
`status` choices: `pending`, `verified`, `failed`, `manual_review`

**Response `200`:**
```json
{ "message": "Education check overridden to 'verified'.", "data": { "..." } }
```

**Error `403`** — non-admin caller
**Error `400`** — invalid `sub_check` or `status` value

---

## Verification (Candidate Self-Service)

### GET `/api/v1/candidates/verifications/me/`

Candidate reads their own verification summary showing current sub-check statuses and missing profile fields.

**Auth:** Required (candidate role)

**Response `200`:**
```json
{
  "overall_status": "pending",
  "education_status": "pending",
  "employment_status": "pending",
  "missing_fields": ["education", "work_experience"]
}
```

---

### POST `/api/v1/candidates/verifications/me/request-recheck/`

Candidate explicitly requests a re-check after updating their profile. Useful after a FAILED check once data has been corrected.

**Auth:** Required (candidate role)

**Body:** None

**Response `200`:**
```json
{
  "message": "Re-check requested. You will be notified once verification is complete — this usually takes a few minutes."
}
```

---

## Notification Types (Candidates App)

| Notification type        | Trigger                                |
|--------------------------|----------------------------------------|
| `verification_passed`    | Background check fully verified        |
| `verification_failed`    | Background check has failed sub-checks |
| `verification_manual`    | Verification requires manual review    |
