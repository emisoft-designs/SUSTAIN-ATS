# Users App — API Reference

Base path: `/api/v1/accounts/`

Authentication is handled by Supabase (JWT RS256/HS256). Django never issues
its own tokens. Tokens are delivered in the JSON body **and** written as
`httpOnly` cookies for browser clients. Header-based auth (Postman/mobile)
and cookie-based auth (browser) are both fully supported.

---

## Authentication Endpoints

### POST `/api/v1/accounts/auth/register/`

Public self-registration for candidates and recruiters.

**Auth:** None

**Body:**
```json
{
  "email": "ada@example.com",
  "password": "SecurePass123",
  "first_name": "Ada",
  "last_name": "Lovelace",
  "role": "candidate"
}
```
`role` choices: `candidate` (default), `recruiter`

**Response `201`:**
```json
{
  "user": {
    "id": "uuid", "supabase_uid": "uuid", "email": "ada@example.com",
    "first_name": "Ada", "last_name": "Lovelace", "role": "candidate",
    "is_verified": false
  },
  "message": "Registration successful.",
  "access_token": "eyJ...",
  "refresh_token": "...",
  "token_type": "bearer",
  "expires_in": 3600
}
```

> If email confirmation is enabled in Supabase, `access_token` and `refresh_token`
> are omitted and the message reads "Please check your email to confirm your account."

**Error `400`** — validation failure
**Error `400`** — email already registered

---

### POST `/api/v1/accounts/auth/login/`

Authenticate via Supabase. Returns tokens in JSON body and sets httpOnly cookies.

**Auth:** None

**Body:**
```json
{ "email": "ada@example.com", "password": "SecurePass123" }
```

**Response `200`:**
```json
{
  "access_token": "eyJ...",
  "refresh_token": "...",
  "token_type": "bearer",
  "expires_in": 3600,
  "user": {
    "id": "uuid", "supabase_uid": "uuid", "email": "ada@example.com",
    "first_name": "Ada", "last_name": "Lovelace", "full_name": "Ada Lovelace",
    "role": "candidate", "is_verified": true
  }
}
```

> **Side effect:** If the account has a pending deletion, logging in automatically
> cancels it and reinstates the account with full access.

**Error `401`** — invalid credentials

---

### POST `/api/v1/accounts/auth/refresh/`

Exchange a refresh token for a new access + refresh token pair.
Reads from body (Postman) or `refresh_token` cookie (browser).

**Auth:** None

**Body (optional for browser clients):**
```json
{ "refresh_token": "..." }
```

**Response `200`:**
```json
{
  "access_token": "eyJ...",
  "refresh_token": "...",
  "token_type": "bearer",
  "expires_in": 3600
}
```

**Error `401`** — token expired or invalid (cookies also cleared)

---

### POST `/api/v1/accounts/auth/logout/`

Revokes the Supabase session and clears both httpOnly cookies.
Always returns `200` — a failed Supabase revoke still clears local cookies.

**Auth:** Required

**Response `200`:**
```json
{ "detail": "Logged out successfully." }
```

---

### POST `/api/v1/accounts/auth/password-reset/`

Trigger a Supabase password reset email. Always returns `200` (no email enumeration).

**Auth:** None

**Body:**
```json
{ "email": "ada@example.com" }
```

**Response `200`:**
```json
{ "detail": "If an account exists for this email, a password reset link has been sent." }
```

---

## Self-Service Profile Endpoints

### GET `/api/v1/accounts/users/me/`

Return the authenticated user's account details.
Append `?include_profile=true` to embed the role-specific profile
(CandidateProfile / RecruiterProfile / InterviewerProfile / etc.).

**Auth:** Required

**Response `200`:**
```json
{
  "id": "uuid",
  "supabase_uid": "uuid",
  "email": "ada@example.com",
  "first_name": "Ada",
  "last_name": "Lovelace",
  "full_name": "Ada Lovelace",
  "phone_number": "+447700900000",
  "role": "candidate",
  "avatar_url": "https://...",
  "is_active": true,
  "is_verified": true,
  "is_pending_deletion": false,
  "deletion_scheduled_at": null,
  "created_at": "2025-01-01T08:00:00Z",
  "profile": { ... }
}
```

---

### PATCH `/api/v1/accounts/users/update_me/`

Update the authenticated user's own editable fields.

**Auth:** Required

**Body (all fields optional):**
```json
{
  "first_name": "Ada",
  "last_name": "Byron",
  "phone_number": "+447700900001",
  "department": "Engineering",
  "avatar_url": "https://cdn.example.com/avatar.jpg"
}
```

**Response `200`:** Full `UserSerializer` response (same as `GET /me/`).

---

## Account Deletion (Self-Service)

Account deletion is a **two-phase soft-delete** with a 30-day grace period.
The original account data is retained in the database but fully anonymised
after phase 2 executes.

### Lifecycle

```
User/Admin requests deletion
         │
         ▼
  is_pending_deletion = True          ← Phase 1: account still ACTIVE
  deletion_scheduled_at = now+30d
  Notification sent to user
         │
   ┌─────┴──────┐
   │            │
User logs      30 days
in / cancels   elapse
   │            │
   ▼            ▼
Deletion    Celery task runs
cancelled    (Phase 2):
             • email renamed → deleted.<uuid>@noreply.internal
             • first/last_name += -DELETED-<uid8>
             • supabase_uid = None  (email freed for re-registration)
             • is_active = False
             • Record stays in DB (audit/FK integrity)
```

---

### DELETE `/api/v1/accounts/users/me/delete/`

User requests soft-deletion of their own account. The account remains
**fully active** for 30 days. Simply logging in again within the
30-day window cancels the deletion automatically.

**Auth:** Required

**Response `200`:**
```json
{
  "detail": "Your account has been scheduled for deletion in 30 days. Simply log back in before that date to cancel this action."
}
```

**Error `409`** — a deletion is already pending:
```json
{
  "detail": "Your account is already scheduled for deletion on 10 March 2026. Log in again or call /me/cancel-deletion/ to cancel."
}
```

---

### POST `/api/v1/accounts/users/me/cancel-deletion/`

Explicitly cancel a pending account deletion. Note: simply logging in
also cancels the deletion automatically — this endpoint is for clients
that want an explicit confirmation flow.

**Auth:** Required

**Response `200`:**
```json
{ "detail": "Account deletion cancelled. Your account is fully active." }
```

**Error `400`** — no pending deletion found:
```json
{ "detail": "No pending deletion found for this account." }
```

---

## Admin User Management

All endpoints below require `Admin` or `Super Admin` role unless noted.

### GET `/api/v1/accounts/users/`

List all users. Paginated (20 per page). Supports filtering, search, ordering.

**Auth:** Admin / Super Admin

**Query params:** `?role=`, `?is_active=`, `?search=`, `?ordering=`

---

### GET `/api/v1/accounts/users/{id}/`

Retrieve a specific user's full account details.

**Auth:** Admin / Super Admin

---

### PUT/PATCH `/api/v1/accounts/users/{id}/`

Update a user's account fields.

**Auth:** Admin / Super Admin

---

### DELETE `/api/v1/accounts/users/{id}/`

**Hard-delete** a user from Django and Supabase Auth. Immediate and irreversible.
Super Admin only. For a grace-period deletion use `POST /{id}/soft-delete/`.

**Auth:** Super Admin

**Response `204`** — no content

---

### POST `/api/v1/accounts/users/admin_create/`

Admin creates an internal user account (pre-confirmed in Supabase Auth, no
email verification required).

**Auth:** Admin / Super Admin

**Role restrictions:**
- `super_admin`, `admin`, `board` → Super Admin only
- All other roles → Admin or Super Admin

**Body:**
```json
{
  "email": "recruiter@acme.com",
  "password": "TempPass123!",
  "first_name": "John",
  "last_name": "Doe",
  "role": "recruiter"
}
```

**Response `201`:**
```json
{
  "user": { "id": "uuid", "email": "...", "role": "recruiter", "is_verified": true },
  "message": "User created successfully."
}
```

---

### POST `/api/v1/accounts/users/{id}/soft-delete/`

Admin schedules a user's account for deletion with the 30-day grace period.
A notification is sent to the user. They can log back in within 30 days to
cancel automatically.

**Auth:** Admin / Super Admin

**Response `200`:**
```json
{ "detail": "Account for user@example.com scheduled for deletion in 30 days." }
```

**Error `409`** — deletion already pending

---

### POST `/api/v1/accounts/users/{id}/cancel-deletion/`

Admin cancels a pending deletion for any user.

**Auth:** Admin / Super Admin

**Response `200`:**
```json
{ "detail": "Deletion cancelled for user@example.com." }
```

---

## Notification Types (Users App)

| Notification type               | Trigger                              |
|---------------------------------|--------------------------------------|
| `account_deletion_scheduled`   | Soft delete requested (self or admin)|
| `account_deletion_cancelled`   | Deletion cancelled (login or action) |

---

## Account Deletion — Technical Notes

### After Phase 2 (PII anonymisation)

| Field            | Before                      | After                                      |
|------------------|-----------------------------|--------------------------------------------|
| `first_name`     | `Ada`                       | `Ada-DELETED-a1b2c3d4`                     |
| `last_name`      | `Lovelace`                  | `Lovelace-DELETED-a1b2c3d4`               |
| `email`          | `ada@example.com`           | `deleted.<uuid>@noreply.internal`          |
| `supabase_uid`   | `<uuid>`                    | `null` (original email freed in Supabase)  |
| `is_active`      | `true`                      | `false`                                    |
| `deletion_executed_at` | `null`               | `<timestamp>`                              |

### Re-registration after deletion

Once Phase 2 executes, the `supabase_uid` is cleared and the original email
is freed. The user can sign up again at `/auth/register/` with the same email
credentials — the system treats this as a completely new account.

### Admin hard-delete

If an admin calls `DELETE /users/{id}/`, the account and all its data are
permanently removed from both Django and Supabase Auth immediately, with no
grace period. The anonymised record created by Phase 2 soft-delete can also
be hard-deleted by a Super Admin at any time.
