# Interviews App — API Reference

Base path: `/api/v1/interviews/`

Covers the full interview workflow: process overview, written assessments, live interview scheduling, slot selection, rescheduling, scoring, and interviewer profiles.

---

## Interview Processes

An `InterviewProcess` is created automatically when an application reaches the `INTERVIEW` stage. It bundles a question bank, a written assessment, and live interview sessions.

### GET `/api/v1/interviews/processes/`

List interview processes.

**Auth:** Required
- Internal staff: all processes
- Candidates: only processes linked to their own applications

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "application": "uuid",
    "status": "in_progress",
    "question_bank": { "id": "uuid", "questions": [] },
    "written_assessment": { "id": "uuid", "status": "pending" },
    "live_interviews": [],
    "created_at": "2025-02-01T10:00:00Z"
  }
]
```

---

### GET `/api/v1/interviews/processes/{id}/`

Retrieve a specific interview process.

**Auth:** Required

**Response `200`:** Full process object.

---

### POST `/api/v1/interviews/processes/{id}/select-questions/`

Interviewer selects questions from the AI-generated question bank.

**Auth:** Required (interviewer or internal staff)

**Body:**
```json
{ "question_ids": ["uuid1", "uuid2", "uuid3"] }
```

**Response `200`:**
```json
{ "message": "3 questions selected." }
```

---

### POST `/api/v1/interviews/processes/{id}/schedule-live/`

Schedule a live interview session with available time slots.

**Auth:** Required (internal staff)

**Body:**
```json
{
  "scheduled_at": "2025-03-01T10:00:00Z",
  "duration_min": 60,
  "meeting_link": "https://meet.google.com/abc-xyz",
  "slots": [
    { "start_time": "2025-03-01T10:00:00Z", "end_time": "2025-03-01T11:00:00Z" },
    { "start_time": "2025-03-02T14:00:00Z", "end_time": "2025-03-02T15:00:00Z" }
  ]
}
```

**Response `201`:**
```json
{
  "message": "Live interview scheduled.",
  "data": {
    "id": "uuid",
    "process": "uuid",
    "scheduled_at": "2025-03-01T10:00:00Z",
    "duration_min": 60,
    "meeting_link": "https://meet.google.com/abc-xyz",
    "availability_slots": []
  }
}
```

---

## Live Interviews

### GET `/api/v1/interviews/live/`

List live interview sessions.

**Auth:** Required
- Internal staff: all sessions
- Candidates: only sessions linked to their own processes

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "process": "uuid",
    "scheduled_at": "2025-03-01T10:00:00Z",
    "duration_min": 60,
    "meeting_link": "https://meet.google.com/abc-xyz",
    "status": "scheduled",
    "panelists": [],
    "availability_slots": [],
    "human_score": null,
    "score_notes": ""
  }
]
```

---

### POST `/api/v1/interviews/live/`

Create a live interview session.

**Auth:** Required

**Body:**
```json
{
  "process": "uuid",
  "scheduled_at": "2025-03-01T10:00:00Z",
  "duration_min": 60,
  "meeting_link": "https://meet.google.com/abc-xyz"
}
```

**Response `201`:** Created live interview object.

---

### GET `/api/v1/interviews/live/{id}/`

Retrieve a specific live interview session.

**Auth:** Required

**Response `200`:** Full interview object.

---

### PUT/PATCH `/api/v1/interviews/live/{id}/`

Update a live interview session.

**Auth:** Required

**Response `200`:** Updated interview object.

---

### DELETE `/api/v1/interviews/live/{id}/`

Delete a live interview session.

**Auth:** Required

**Response `204`:** No content.

---

### POST `/api/v1/interviews/live/{id}/select-slot/`

Candidate selects their preferred interview time slot.

**Auth:** Required (candidate role)

**Body:**
```json
{ "slot_id": "uuid" }
```

**Response `200`:**
```json
{
  "message": "Slot selected successfully.",
  "data": {
    "id": "uuid",
    "start_time": "2025-03-01T10:00:00Z",
    "end_time": "2025-03-01T11:00:00Z",
    "selected": true
  }
}
```

---

### POST `/api/v1/interviews/live/{id}/reschedule/`

Candidate requests to reschedule this interview. A reschedule request is created and the hiring team is notified.

**Auth:** Required (candidate role)

**Body:**
```json
{ "reason": "I have a prior commitment at that time. Could we reschedule to the following week?" }
```

**Response `201`:**
```json
{
  "message": "Reschedule request submitted.",
  "data": {
    "id": "uuid",
    "interview": "uuid",
    "reason": "I have a prior commitment...",
    "status": "pending",
    "created_at": "2025-02-25T09:00:00Z"
  }
}
```

---

### POST `/api/v1/interviews/live/{id}/score/`

Human interviewer submits their score for this live interview session.

**Auth:** Required (interviewer role)

**Body:**
```json
{
  "score": 78,
  "notes": "Strong problem-solving but communication could be clearer."
}
```

`score` — integer 0–100

**Response `200`:**
```json
{
  "message": "Score submitted.",
  "data": { "id": "uuid", "human_score": 78, "score_notes": "Strong problem-solving..." }
}
```

---

### GET `/api/v1/interviews/live/{id}/reschedule-requests/`

List all reschedule requests for this interview session.

**Auth:** Required (internal staff)

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "interview": "uuid",
    "reason": "Prior commitment",
    "status": "pending",
    "created_at": "2025-02-25T09:00:00Z"
  }
]
```

---

## Written Assessments

### GET `/api/v1/interviews/assessments/`

List written assessments.

**Auth:** Required
- Internal staff: all assessments
- Candidates: only their own

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "process": "uuid",
    "status": "pending",
    "answers": [],
    "ai_score": null,
    "created_at": "2025-02-01T10:00:00Z"
  }
]
```

---

### GET `/api/v1/interviews/assessments/{id}/`

Retrieve a specific written assessment including questions and answers.

**Auth:** Required

---

### POST `/api/v1/interviews/assessments/{id}/submit/`

Candidate submits their written assessment answers. Triggers AI grading asynchronously.

**Auth:** Required

**Body:**
```json
{
  "answers": [
    { "question_id": "uuid", "answer": "My approach would be to first identify..." },
    { "question_id": "uuid", "answer": "I would use a binary search algorithm..." }
  ]
}
```

**Response `200`:**
```json
{
  "message": "Assessment submitted. AI grading in progress.",
  "data": { "id": "uuid", "status": "submitted", "answers": [] }
}
```

**Error `400`** — `answers` list is required or empty.

---

## Interviewer Profiles

### GET `/api/v1/interviews/interviewer-profiles/`

List all interviewer profiles. Admin / internal staff only.

**Auth:** Required (internal staff)

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "user": { "id": "uuid", "full_name": "Jane Smith", "email": "jane@acme.com" },
    "specializations": ["Backend", "System Design"],
    "max_interviews_per_week": 5,
    "bio": "Senior engineer with 10 years experience..."
  }
]
```

---

### GET `/api/v1/interviews/interviewer-profiles/{id}/`

Retrieve a specific interviewer profile.

**Auth:** Required (internal staff)

---

### GET/PATCH `/api/v1/interviews/interviewer-profiles/me/`

Interviewer reads or updates their own profile.

**Auth:** Required (any authenticated user — auto-creates profile if not exists)

**GET Response `200`:** Full interviewer profile object.

**PATCH Body (all optional):**
```json
{
  "specializations": ["Backend", "System Design", "Distributed Systems"],
  "max_interviews_per_week": 4,
  "bio": "Updated bio..."
}
```

**PATCH Response `200`:**
```json
{ "message": "Profile updated.", "data": { "..." } }
```

---

## Notification Types (Interviews App)

| Notification type           | Trigger                                      |
|-----------------------------|----------------------------------------------|
| `interview_scheduled`       | Live interview session scheduled             |
| `interview_slot_available`  | Availability slots offered to candidate      |
| `slot_selected`             | Candidate selects a time slot                |
| `reschedule_requested`      | Candidate submits reschedule request         |
| `assessment_submitted`      | Candidate submits written assessment         |
| `assessment_graded`         | AI completes assessment grading              |
| `video_reviewed`            | AI completes video review                    |
