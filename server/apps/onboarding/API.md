# Onboarding App — API Reference

Base path: `/api/v1/onboarding/`

Manages post-hire onboarding: visa processing, travel arrangements, documentation, IT setup, and orientation tasks.

An `OnboardingProcess` is created automatically when a recruiter approves a candidate (application stage moves to `HIRED`). Each process contains multiple `OnboardingTask` items managed by internal staff.

---

## Onboarding Processes

### GET `/api/v1/onboarding/processes/`

List onboarding processes.

**Auth:** Required
- Internal staff: see all processes
- Candidates: see only their own process

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "application": {
      "id": "uuid",
      "candidate": { "id": "uuid", "full_name": "Ada Lovelace" },
      "job": { "id": "uuid", "title": "Senior Python Developer" }
    },
    "status": "in_progress",
    "start_date": "2025-03-01",
    "notes": "New hire from London office.",
    "tasks": [],
    "created_at": "2025-02-28T10:00:00Z"
  }
]
```

`status` choices: `not_started`, `in_progress`, `blocked`, `completed`

---

### POST `/api/v1/onboarding/processes/`

Manually create an onboarding process. In practice, processes are auto-created by the `initiate_onboarding` Celery task when an application reaches `HIRED` status.

**Auth:** Required (internal staff)

**Body:**
```json
{
  "application": "uuid",
  "start_date": "2025-03-01",
  "notes": "Relocation support required."
}
```

**Response `201`:** Created process object. Sends `onboarding_started` notification to the candidate.

---

### GET `/api/v1/onboarding/processes/{id}/`

Retrieve a specific onboarding process.

**Auth:** Required

**Response `200`:** Full process object including all tasks.

---

### PUT/PATCH `/api/v1/onboarding/processes/{id}/`

Update an onboarding process.

**Auth:** Required (internal staff)

**Body (PATCH — all optional):**
```json
{
  "start_date": "2025-03-15",
  "notes": "Start date pushed back by 2 weeks.",
  "status": "in_progress"
}
```

**Response `200`:** Updated process object.

---

### DELETE `/api/v1/onboarding/processes/{id}/`

Delete an onboarding process.

**Auth:** Required (internal staff)

**Response `204`:** No content.

---

## Onboarding Tasks

### GET `/api/v1/onboarding/tasks/`

List all onboarding tasks. Internal staff only.

**Auth:** Required (internal staff)

**Query params:**
- `?process=uuid` — filter by process
- `?assigned_to=uuid` — filter by assignee
- `?status=` — filter by task status

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "process": "uuid",
    "title": "Submit visa documentation",
    "category": "visa",
    "status": "pending",
    "assigned_to": { "id": "uuid", "full_name": "HR Team" },
    "due_date": "2025-03-05",
    "completed_at": null,
    "blocked_reason": "",
    "notes": ""
  }
]
```

`status` choices: `pending`, `in_progress`, `completed`, `blocked`
`category` choices: `visa`, `travel`, `documentation`, `it_setup`, `orientation`, `other`

---

### POST `/api/v1/onboarding/tasks/`

Create a new onboarding task. Sends `onboarding_task_assigned` notification to the assignee.

**Auth:** Required (internal staff)

**Body:**
```json
{
  "process": "uuid",
  "title": "Submit visa documentation",
  "category": "visa",
  "assigned_to": "uuid",
  "due_date": "2025-03-05",
  "notes": "Work visa B1 required for US travel."
}
```

**Response `201`:** Created task object.

---

### GET `/api/v1/onboarding/tasks/{id}/`

Retrieve a specific onboarding task.

**Auth:** Required (internal staff)

---

### PUT/PATCH `/api/v1/onboarding/tasks/{id}/`

Update an onboarding task.

**Auth:** Required (internal staff)

**Body (PATCH — all optional):**
```json
{
  "status": "in_progress",
  "due_date": "2025-03-10"
}
```

**Response `200`:** Updated task object.

---

### DELETE `/api/v1/onboarding/tasks/{id}/`

Delete an onboarding task.

**Auth:** Required (internal staff)

**Response `204`:** No content.

---

### POST `/api/v1/onboarding/tasks/{id}/complete/`

Mark a task as completed. Cascades status update to the parent process (e.g., sets process to `completed` if all tasks are done).

**Auth:** Required (internal staff)

**Body:** None

**Response `200`:**
```json
{ "message": "Task marked as completed." }
```

---

### POST `/api/v1/onboarding/tasks/{id}/block/`

Mark a task as blocked with an optional reason. Cascades status update to the parent process (sets process to `blocked`).

**Auth:** Required (internal staff)

**Body:**
```json
{ "reason": "Waiting for candidate to provide updated passport." }
```

**Response `200`:**
```json
{ "message": "Task marked as blocked." }
```

---

## Notification Types (Onboarding App)

| Notification type          | Trigger                                   |
|----------------------------|-------------------------------------------|
| `onboarding_started`       | Onboarding process initiated for new hire |
| `onboarding_task_assigned` | Task assigned to a staff member           |
