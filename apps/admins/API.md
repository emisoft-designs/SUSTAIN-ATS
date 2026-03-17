# Admins App — API Reference

Base path: `/api/v1/admin/`

Provides platform administration: user management, bulk email, in-app messaging, internal notes, system configuration, job moderation, and application oversight.

**Auth levels:**
- `admin` — can manage most resources but cannot touch super_admin or board accounts
- `super_admin` — full platform access including secret configs and hard-deletes

---

## User Management

### GET `/api/v1/admin/users/`

List all users with filtering and search. Paginated (20 per page).

**Auth:** Required (admin or super_admin)

**Query params:**
- `?role=` — filter by role (`candidate`, `recruiter`, `interviewer`, `admin`, `super_admin`, `board`)
- `?is_active=true|false` — filter by active status
- `?search=` — search by email, first name, or last name
- `?department=` — filter by department

**Response `200`:**
```json
{
  "count": 1420,
  "next": "https://api.example.com/api/v1/admin/users/?page=2",
  "previous": null,
  "results": [
    {
      "id": "uuid",
      "email": "ada@example.com",
      "first_name": "Ada",
      "last_name": "Lovelace",
      "role": "candidate",
      "is_active": true,
      "is_verified": true,
      "created_at": "2025-01-01T08:00:00Z"
    }
  ]
}
```

---

### GET `/api/v1/admin/users/{id}/`

Retrieve full account details for a specific user.

**Auth:** Required (admin or super_admin)

**Response `200`:**
```json
{
  "id": "uuid",
  "supabase_uid": "uuid",
  "email": "ada@example.com",
  "first_name": "Ada",
  "last_name": "Lovelace",
  "full_name": "Ada Lovelace",
  "role": "candidate",
  "is_active": true,
  "is_verified": true,
  "is_pending_deletion": false,
  "deletion_scheduled_at": null,
  "department": null,
  "phone_number": null,
  "created_at": "2025-01-01T08:00:00Z"
}
```

---

### PUT/PATCH `/api/v1/admin/users/{id}/`

Update a user's account fields.

**Auth:** Required (admin or super_admin)

**Body (PATCH — all optional):**
```json
{
  "first_name": "Ada",
  "last_name": "Lovelace-Updated",
  "department": "Engineering",
  "phone_number": "+447700900000"
}
```

**Response `200`:** Updated user detail object.

**Error `403`** — admin attempting to update a super_admin account.

---

### DELETE `/api/v1/admin/users/{id}/`

Hard-delete a user from Django and Supabase Auth. Immediate and irreversible.

**Auth:** Required (super_admin only)

**Response `204`:** No content.

**Error `403`** — caller is not super_admin.

---

### POST `/api/v1/admin/users/create-user/`

Admin creates an internal user account. The account is pre-confirmed in Supabase Auth — no email verification required.

**Auth:** Required (admin or super_admin)

**Role restrictions:**
- Creating `super_admin`, `admin`, or `board` roles requires super_admin
- All other roles can be created by admin or super_admin

**Body:**
```json
{
  "email": "interviewer@acme.com",
  "password": "TempPass123!",
  "first_name": "Jane",
  "last_name": "Smith",
  "role": "interviewer"
}
```

**Response `201`:**
```json
{
  "user": { "id": "uuid", "email": "interviewer@acme.com", "role": "interviewer", "is_verified": true },
  "message": "User created successfully."
}
```

**Error `403`** — admin trying to create super_admin/admin/board.

---

### POST `/api/v1/admin/users/{id}/suspend/`

Suspend (deactivate) a user account. Admins cannot suspend themselves.

**Auth:** Required (admin or super_admin)

**Body:** None

**Response `200`:**
```json
{ "message": "User ada@example.com suspended.", "data": { "id": "uuid", "is_active": false } }
```

**Error `400`** — attempting to suspend yourself.

---

### POST `/api/v1/admin/users/{id}/activate/`

Re-activate a suspended user account.

**Auth:** Required (admin or super_admin)

**Body:** None

**Response `200`:**
```json
{ "message": "User ada@example.com activated.", "data": { "id": "uuid", "is_active": true } }
```

---

### POST `/api/v1/admin/users/{id}/change-role/`

Change a user's platform role. Logged to audit trail.

**Auth:** Required (admin or super_admin)

**Body:**
```json
{
  "role": "recruiter",
  "reason": "Promoted from candidate to recruiter after internal hire."
}
```

**Response `200`:**
```json
{ "message": "Role changed to 'recruiter'.", "data": { "id": "uuid", "role": "recruiter" } }
```

**Error `403`** — admin attempting to assign super_admin/admin/board role.

---

### POST `/api/v1/admin/users/{id}/send-email/`

Send a targeted email to a specific user.

**Auth:** Required (admin or super_admin)

**Body:**
```json
{
  "subject": "Action Required: Profile Incomplete",
  "body": "Dear Ada, please complete your profile to continue...",
  "template_id": "uuid"
}
```

`template_id` is optional — omit to send a plain email.

**Response `200`:**
```json
{ "message": "Email queued for delivery.", "data": { "id": "uuid", "status": "queued" } }
```

---

### POST `/api/v1/admin/users/{id}/send-message/`

Send an in-app admin message to a specific user.

**Auth:** Required (admin or super_admin)

**Body:**
```json
{
  "subject": "Welcome to SUSTAIN-ATS",
  "content": "Hello Ada, welcome to the platform!",
  "priority": "normal"
}
```

**Response `201`:**
```json
{
  "message": "Message sent.",
  "data": {
    "id": "uuid",
    "sender": { "full_name": "Admin" },
    "recipient": { "full_name": "Ada Lovelace" },
    "subject": "Welcome to SUSTAIN-ATS",
    "content": "Hello Ada, welcome to the platform!",
    "priority": "normal",
    "created_at": "2025-01-20T10:00:00Z"
  }
}
```

---

### GET `/api/v1/admin/users/{id}/notes/`

List admin notes attached to this user.

**Auth:** Required (admin or super_admin)

**Response `200`:** List of note objects.

---

## Email Templates

### GET `/api/v1/admin/email-templates/`

List all email templates (lite view: id, name, notification_type).

**Auth:** Required (admin or super_admin)

---

### POST `/api/v1/admin/email-templates/`

Create a new email template.

**Auth:** Required (admin or super_admin)

**Body:**
```json
{
  "name": "Welcome Email",
  "subject": "Welcome to SUSTAIN-ATS, {{first_name}}!",
  "body": "Dear {{first_name}}, your account has been created...",
  "notification_type": "welcome",
  "is_active": true
}
```

**Response `201`:** Created template object.

---

### GET `/api/v1/admin/email-templates/{id}/`

Retrieve a specific template (full view with body).

**Auth:** Required (admin or super_admin)

---

### PUT/PATCH `/api/v1/admin/email-templates/{id}/`

Update an email template.

**Auth:** Required (admin or super_admin)

---

### DELETE `/api/v1/admin/email-templates/{id}/`

Delete an email template.

**Auth:** Required (admin or super_admin)

**Response `204`:** No content.

---

### GET `/api/v1/admin/email-templates/active/`

List only active templates for select dropdowns in admin UI.

**Auth:** Required (admin or super_admin)

---

## Email Sending

### POST `/api/v1/admin/email/send/`

Send a single targeted email to a user or arbitrary address.

**Auth:** Required (admin or super_admin)

**Body:**
```json
{
  "recipient_id": "uuid",
  "subject": "Your application status",
  "body": "Dear candidate, we have reviewed your application...",
  "template_id": "uuid"
}
```

Either `recipient_id` (Django user UUID) or `recipient_email` (arbitrary address) must be provided.

**Response `200`:**
```json
{ "message": "Email queued for delivery.", "data": { "id": "uuid", "status": "queued" } }
```

---

### POST `/api/v1/admin/email/bulk/`

Send a bulk email to all users of a role, or to a list of user IDs.

**Auth:** Required (admin or super_admin)

**Body — by role:**
```json
{
  "role": "candidate",
  "subject": "Platform Update",
  "body": "We have released new features...",
  "template_id": "uuid"
}
```

**Body — by user IDs:**
```json
{
  "user_ids": ["uuid1", "uuid2"],
  "subject": "Action Required",
  "body": "Please complete your profile..."
}
```

**Response `202`:**
```json
{ "message": "Bulk email queued for delivery.", "data": { "bulk_send_id": "uuid" } }
```

---

## Email Logs

### GET `/api/v1/admin/email-logs/`

Read-only paginated log of all sent emails. Filterable.

**Auth:** Required (admin or super_admin)

**Query params:**
- `?status=` — `queued`, `sent`, `failed`, `bounced`
- `?recipient_email=` — partial match search
- `?bulk_send_id=` — filter by a bulk send batch UUID
- `?date_from=YYYY-MM-DD`
- `?date_to=YYYY-MM-DD`

**Response `200`:**
```json
{
  "count": 850,
  "results": [
    {
      "id": "uuid",
      "sent_by": { "id": "uuid", "email": "admin@acme.com" },
      "recipient_email": "ada@example.com",
      "subject": "Your application status",
      "status": "sent",
      "bulk_send_id": null,
      "created_at": "2025-01-20T10:00:00Z"
    }
  ]
}
```

---

### GET `/api/v1/admin/email-logs/{id}/`

Retrieve a specific email log entry.

**Auth:** Required (admin or super_admin)

---

## Admin Chat (In-App Messaging)

### GET `/api/v1/admin/chat/`

List in-app messages sent by the current admin.

**Auth:** Required (admin or super_admin)

**Response `200`:** Paginated list of admin chat message objects.

---

### POST `/api/v1/admin/chat/send/`

Send an in-app message to any user.

**Auth:** Required (admin or super_admin)

**Body:**
```json
{
  "recipient_id": "uuid",
  "subject": "Account Notice",
  "content": "Please review and update your profile...",
  "priority": "normal"
}
```

`priority` choices: `low`, `normal`, `high`, `urgent`

**Response `201`:**
```json
{
  "message": "Message sent.",
  "data": {
    "id": "uuid",
    "sender": { "full_name": "Admin" },
    "recipient": { "full_name": "Ada Lovelace" },
    "subject": "Account Notice",
    "content": "Please review and update your profile...",
    "priority": "normal",
    "read": false,
    "created_at": "2025-01-20T10:00:00Z"
  }
}
```

---

### GET `/api/v1/admin/chat/received/`

Messages received by the current user from admins. Automatically marks them as read.

**Auth:** Required

**Response `200`:** Paginated list of received admin messages.

---

### GET `/api/v1/admin/chat/{id}/`

Retrieve a specific admin chat message.

**Auth:** Required (admin or super_admin)

---

### POST `/api/v1/admin/chat/{id}/mark-read/`

Mark a specific received admin message as read.

**Auth:** Required (message recipient)

**Body:** None

**Response `200`:**
```json
{ "message": "Marked as read." }
```

**Error `403`** — caller is not the message recipient.

---

## Admin Notes

### GET `/api/v1/admin/notes/`

List internal admin notes. Filterable by resource.

**Auth:** Required (internal staff)

**Query params:**
- `?resource_type=` — e.g., `user`, `application`, `job`
- `?resource_id=` — UUID of the target resource

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "author": { "full_name": "Admin" },
    "resource_type": "user",
    "resource_id": "uuid",
    "content": "Candidate flagged for potential fraud — verify documents manually.",
    "is_pinned": true,
    "created_at": "2025-01-20T10:00:00Z"
  }
]
```

---

### POST `/api/v1/admin/notes/`

Create an admin note attached to any resource.

**Auth:** Required (internal staff)

**Body:**
```json
{
  "resource_type": "user",
  "resource_id": "uuid",
  "content": "Candidate flagged for potential fraud — verify documents manually."
}
```

**Response `201`:** Created note object.

---

### GET/PUT/PATCH/DELETE `/api/v1/admin/notes/{id}/`

Retrieve, update, or delete a note.

**Auth:** Required (internal staff)

---

### POST `/api/v1/admin/notes/{id}/pin/`

Toggle pin status on a note (pinned notes appear first in listings).

**Auth:** Required (internal staff)

**Body:** None

**Response `200`:**
```json
{ "message": "Note pinned.", "data": { "id": "uuid", "is_pinned": true } }
```

---

## System Configuration

### GET `/api/v1/admin/system-config/`

List platform configuration entries.

**Auth:** Required (admin or super_admin)

> Non-super-admins cannot see entries marked `is_secret = true`.

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "key": "max_applications_per_candidate",
    "value": "10",
    "description": "Maximum concurrent active applications per candidate",
    "is_secret": false,
    "updated_by": { "full_name": "Super Admin" },
    "updated_at": "2025-01-01T08:00:00Z"
  }
]
```

---

### POST `/api/v1/admin/system-config/`

Create a new configuration entry.

**Auth:** Required (super_admin only)

**Body:**
```json
{
  "key": "max_applications_per_candidate",
  "value": "10",
  "description": "Maximum concurrent active applications per candidate",
  "is_secret": false
}
```

**Response `201`:** Created configuration object.

---

### GET `/api/v1/admin/system-config/{id}/`

Retrieve a specific configuration entry.

**Auth:** Required (admin or super_admin)

---

### PUT/PATCH `/api/v1/admin/system-config/{id}/`

Update a configuration entry.

**Auth:** Required (super_admin only)

**Body (PATCH — all optional):**
```json
{ "value": "15" }
```

---

### DELETE `/api/v1/admin/system-config/{id}/`

Delete a configuration entry.

**Auth:** Required (super_admin only)

**Response `204`:** No content.

---

## Job Moderation

### GET `/api/v1/admin/jobs/`

List all job posts for admin oversight. Filterable.

**Auth:** Required (admin or super_admin)

**Query params:**
- `?is_active=true|false`
- `?is_published=true|false`
- `?search=` — partial match on title

**Response `200`:** Paginated list of full job post objects.

---

### GET `/api/v1/admin/jobs/{id}/`

Retrieve a specific job for moderation.

**Auth:** Required (admin or super_admin)

---

### PUT/PATCH `/api/v1/admin/jobs/{id}/`

Update a job post.

**Auth:** Required (admin or super_admin)

---

### DELETE `/api/v1/admin/jobs/{id}/`

Delete a job post.

**Auth:** Required (admin or super_admin)

**Response `204`:** No content.

---

### POST `/api/v1/admin/jobs/{id}/publish/`

Admin force-publishes a job post. Logged to audit trail.

**Auth:** Required (admin or super_admin)

**Body:** None

**Response `200`:**
```json
{ "message": "Job 'Senior Python Developer' published." }
```

---

### POST `/api/v1/admin/jobs/{id}/unpublish/`

Admin unpublishes a job post. Logged to audit trail.

**Auth:** Required (admin or super_admin)

**Body:** None

**Response `200`:**
```json
{ "message": "Job 'Senior Python Developer' unpublished." }
```

---

## Application Oversight

### GET `/api/v1/admin/applications/`

Read-only admin view of all applications. Filterable.

**Auth:** Required (admin or super_admin)

**Query params:**
- `?stage=` — pipeline stage
- `?status=` — application status
- `?job_id=` — filter by job UUID

**Response `200`:** Paginated list of full application objects.

---

### GET `/api/v1/admin/applications/{id}/`

Retrieve a specific application.

**Auth:** Required (admin or super_admin)
