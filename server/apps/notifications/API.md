# Notifications App — API Reference

Base path: `/api/v1/notifications/`

Real-time notifications are delivered via WebSocket (Django Channels). REST endpoints provide the inbox, unread counts, preference management, and push subscription management.

---

## REST Endpoints

### GET `/api/v1/notifications/`

Retrieve the authenticated user's notification inbox, paginated and ordered by newest first.

**Auth:** Required

**Query params:**
- `?type=` — filter by `notification_type` (e.g., `stage_advanced`, `new_message`, `interview_scheduled`)
- `?read=true|false` — filter by read status
- `?priority=low|normal|high|urgent` — filter by priority

**Response `200`:**
```json
{
  "count": 12,
  "next": "https://api.example.com/api/v1/notifications/?page=2",
  "previous": null,
  "results": [
    {
      "id": "uuid",
      "notification_type": "stage_advanced",
      "title": "Application Update",
      "message": "Your application for 'Senior Python Developer' has been advanced to SCREENING.",
      "priority": "normal",
      "read": false,
      "read_at": null,
      "created_at": "2025-01-20T09:00:00Z",
      "data": { "application_id": "uuid", "stage": "SCREENING" }
    }
  ]
}
```

---

### GET `/api/v1/notifications/{id}/`

Retrieve a single notification. **Automatically marks it as read.**

**Auth:** Required

**Response `200`:**
```json
{
  "id": "uuid",
  "notification_type": "stage_advanced",
  "title": "Application Update",
  "message": "Your application has been advanced to SCREENING.",
  "priority": "normal",
  "read": true,
  "read_at": "2025-01-20T09:05:00Z",
  "created_at": "2025-01-20T09:00:00Z",
  "data": {}
}
```

---

### GET `/api/v1/notifications/unread-count/`

Quick unread badge count — intended for header bell icon polling.

**Auth:** Required

**Response `200`:**
```json
{ "count": 5 }
```

---

### POST `/api/v1/notifications/mark-read/`

Bulk mark notifications as read.

**Auth:** Required

**Body — mark all:**
```json
{ "mark_all": true }
```

**Body — mark specific IDs:**
```json
{ "notification_ids": ["uuid1", "uuid2", "uuid3"] }
```

**Response `200`:**
```json
{ "message": "3 notification(s) marked as read.", "data": { "updated": 3 } }
```

---

### POST `/api/v1/notifications/{id}/read/`

Mark a single notification as read.

**Auth:** Required

**Body:** None

**Response `200`:**
```json
{ "message": "Marked as read.", "data": { "id": "uuid", "read": true } }
```

---

### DELETE `/api/v1/notifications/clear-read/`

Delete all read notifications for the current user.

**Auth:** Required

**Body:** None

**Response `200`:**
```json
{ "message": "8 read notification(s) deleted.", "data": { "deleted": 8 } }
```

---

## Notification Preferences

### GET `/api/v1/notifications/preferences/`

Retrieve the authenticated user's notification preferences (auto-created if not exists).

**Auth:** Required

**Response `200`:**
```json
{
  "id": "uuid",
  "user": "uuid",
  "email_enabled": true,
  "push_enabled": true,
  "in_app_enabled": true,
  "quiet_hours_start": "22:00",
  "quiet_hours_end": "08:00",
  "muted_types": []
}
```

---

### PATCH `/api/v1/notifications/preferences/`

Update notification preferences.

**Auth:** Required

**Body (all optional):**
```json
{
  "email_enabled": false,
  "push_enabled": true,
  "quiet_hours_start": "21:00",
  "quiet_hours_end": "07:00",
  "muted_types": ["new_job_posted"]
}
```

**Response `200`:**
```json
{ "message": "Preferences updated.", "data": { "..." } }
```

---

## Push Subscriptions

### GET `/api/v1/notifications/push-subscriptions/`

List the current user's push notification subscriptions.

**Auth:** Required

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "endpoint": "https://fcm.googleapis.com/fcm/send/...",
    "is_active": true,
    "user_agent": "Mozilla/5.0...",
    "created_at": "2025-01-01T10:00:00Z"
  }
]
```

---

### POST `/api/v1/notifications/push-subscriptions/`

Register a push notification subscription (upserts on duplicate endpoint).

**Auth:** Required

**Body:**
```json
{
  "endpoint": "https://fcm.googleapis.com/fcm/send/abc123",
  "p256dh": "BNJ...",
  "auth": "xyz..."
}
```

**Response `201`:** Created subscription object.

---

### DELETE `/api/v1/notifications/push-subscriptions/{id}/`

Deactivate a push subscription (sets `is_active = false`).

**Auth:** Required

**Response `204`:** No content.

---

## Notification Templates (Admin)

### GET `/api/v1/notifications/templates/`

List all notification templates.

**Auth:** Required (admin)

**Response `200`:** List of template objects.

---

### POST `/api/v1/notifications/templates/`

Create a new notification template.

**Auth:** Required (admin)

**Body:**
```json
{
  "name": "Interview Reminder",
  "notification_type": "interview_scheduled",
  "title_template": "Reminder: Interview at {{time}}",
  "message_template": "You have an interview scheduled for {{job_title}} at {{time}}.",
  "is_active": true
}
```

**Response `201`:** Created template object.

---

### GET/PUT/PATCH/DELETE `/api/v1/notifications/templates/{id}/`

Retrieve, update, or delete a template.

**Auth:** Required (admin)

---

### GET `/api/v1/notifications/templates/active/`

List only active templates — for select dropdowns in admin UI.

**Auth:** Required (admin)

**Response `200`:** List of lite template objects (id, name, notification_type).

---

### POST `/api/v1/notifications/templates/broadcast/`

Send a notification to all users of a role, or to a specific list of user IDs.

**Auth:** Required (admin)

**Body — broadcast to role:**
```json
{
  "role": "candidate",
  "notification_type": "system_notice",
  "title": "Platform Maintenance",
  "message": "The platform will be undergoing maintenance on Sunday from 2am–4am UTC.",
  "priority": "high"
}
```

**Body — broadcast to specific users:**
```json
{
  "user_ids": ["uuid1", "uuid2", "uuid3"],
  "notification_type": "system_notice",
  "title": "Action Required",
  "message": "Please update your profile to continue.",
  "priority": "normal"
}
```

**Response `200`:**
```json
{ "message": "Broadcast queued for role 'candidate'." }
```

**Error `400`** — missing `title`, `message`, or neither `role` nor `user_ids` provided.

---

## WebSocket — Real-Time Notifications

### Connection

```
ws://<host>/ws/notifications/?token=<supabase_access_token>
```

Authentication is performed via the `token` query parameter (Supabase JWT). The connection is rejected with code `4001` if the token is invalid or missing.

Upon successful connection the server immediately sends the current unread count:
```json
{ "type": "unread_count", "payload": { "count": 5 } }
```

### Server → Client Messages

| `type`           | When sent                                  | Payload                              |
|------------------|--------------------------------------------|--------------------------------------|
| `unread_count`   | On connect, and after any read/mark action | `{ "count": <int> }`                |
| `notification`   | When a new notification arrives            | Full notification serializer object  |
| `pong`           | In response to client `ping`               | `{}`                                 |

**Example `notification` message:**
```json
{
  "type": "notification",
  "payload": {
    "id": "uuid",
    "notification_type": "stage_advanced",
    "title": "Application Update",
    "message": "Your application has been advanced to SCREENING.",
    "priority": "normal",
    "read": false,
    "created_at": "2025-01-20T09:00:00Z"
  }
}
```

### Client → Server Messages

| `type`         | Purpose                           | Payload                              |
|----------------|-----------------------------------|--------------------------------------|
| `mark_read`    | Mark a notification as read       | `{ "notification_id": "<uuid>" }`   |
| `mark_all_read`| Mark all notifications as read    | `{}`                                 |
| `ping`         | Keep-alive / heartbeat            | `{}`                                 |

**Example `mark_read` message:**
```json
{
  "type": "mark_read",
  "payload": { "notification_id": "uuid" }
}
```

After `mark_read`, the server responds with an updated `unread_count` message.

---

## Notification Types — Platform-Wide Reference

| Notification type                | Trigger                                      |
|----------------------------------|----------------------------------------------|
| `account_deletion_scheduled`     | User or admin schedules account deletion     |
| `account_deletion_cancelled`     | Deletion cancelled (login or explicit action)|
| `verification_passed`            | Background check fully verified              |
| `verification_failed`            | Background check has failed sub-checks       |
| `verification_manual`            | Verification requires manual review          |
| `application_submitted`          | Candidate submits application                |
| `stage_advanced`                 | Application moves to new pipeline stage      |
| `application_rejected`           | Recruiter records rejected decision          |
| `offer_extended`                 | Application advances to OFFER stage          |
| `hired`                          | Candidate hired                              |
| `new_job_posted`                 | Job published — sent to all active candidates|
| `interview_scheduled`            | Live interview session scheduled             |
| `interview_slot_available`       | Availability slots offered to candidate      |
| `slot_selected`                  | Candidate selects a time slot                |
| `reschedule_requested`           | Candidate requests reschedule                |
| `assessment_submitted`           | Candidate submits written assessment         |
| `assessment_graded`              | AI completes assessment grading              |
| `video_reviewed`                 | AI completes video review                    |
| `new_message`                    | New chat message received                    |
| `onboarding_started`             | Onboarding process initiated for new hire    |
| `onboarding_task_assigned`       | Onboarding task assigned to a user           |
| `system_notice`                  | Admin broadcast to users                     |
