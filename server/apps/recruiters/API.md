# Recruiters App — API Reference

Base path: `/api/v1/recruiters/`

All endpoints require authentication (JWT via `Authorization: Bearer <token>` header or `access_token` httpOnly cookie).

---

## Companies

### GET `/api/v1/recruiters/companies/`

List all companies with nested recruiters and hiring teams.

**Auth:** Required

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "name": "Acme Corp",
    "industry": "Technology",
    "website": "https://acme.com",
    "logo_url": "https://cdn.example.com/logo.png",
    "description": "A leading tech company...",
    "size": "500-1000",
    "location": "London, UK",
    "recruiters": [],
    "teams": []
  }
]
```

---

### POST `/api/v1/recruiters/companies/`

Create a new company record.

**Auth:** Required (admin only)

**Body:**
```json
{
  "name": "Acme Corp",
  "industry": "Technology",
  "website": "https://acme.com",
  "description": "A leading tech company...",
  "size": "500-1000",
  "location": "London, UK"
}
```

**Response `201`:** Created company object.

---

### GET `/api/v1/recruiters/companies/{id}/`

Retrieve a specific company by UUID.

**Auth:** Required

**Response `200`:** Full company object with nested recruiters and teams.

---

### PUT/PATCH `/api/v1/recruiters/companies/{id}/`

Update company details.

**Auth:** Required

**Body (PATCH — all optional):**
```json
{
  "name": "Acme Corporation",
  "size": "1000-5000"
}
```

**Response `200`:** Updated company object.

---

### DELETE `/api/v1/recruiters/companies/{id}/`

Delete a company record.

**Auth:** Required (admin only)

**Response `204`:** No content.

---

## Recruiter Profiles

### GET `/api/v1/recruiters/profiles/`

List recruiter profiles.

**Auth:** Required (recruiter or admin)
- Recruiters: returns only their own profile
- Admins/Super Admins: returns all profiles

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "user": {
      "id": "uuid",
      "email": "recruiter@acme.com",
      "first_name": "John",
      "last_name": "Doe"
    },
    "company": { "id": "uuid", "name": "Acme Corp" },
    "job_title": "Senior Recruiter",
    "department": "Talent Acquisition",
    "bio": "Specialist in tech recruitment...",
    "linkedin_url": "https://linkedin.com/in/johndoe",
    "specializations": ["Engineering", "Product"]
  }
]
```

---

### POST `/api/v1/recruiters/profiles/`

Create a recruiter profile for the authenticated user.

**Auth:** Required (recruiter or admin)

**Body:**
```json
{
  "company": "uuid",
  "job_title": "Senior Recruiter",
  "department": "Talent Acquisition",
  "bio": "5 years in tech recruitment...",
  "specializations": ["Engineering", "Data Science"]
}
```

**Response `201`:** Created profile object.

---

### GET `/api/v1/recruiters/profiles/{id}/`

Retrieve a specific recruiter profile.

**Auth:** Required (recruiter or admin)

**Response `200`:** Full profile object.

---

### PUT/PATCH `/api/v1/recruiters/profiles/{id}/`

Update a recruiter profile.

**Auth:** Required (recruiter or admin)

**Body (PATCH — all optional):**
```json
{
  "job_title": "Lead Recruiter",
  "bio": "Updated bio..."
}
```

**Response `200`:** Updated profile object.

---

### DELETE `/api/v1/recruiters/profiles/{id}/`

Delete a recruiter profile.

**Auth:** Required (recruiter or admin)

**Response `204`:** No content.

---

### GET `/api/v1/recruiters/profiles/me/`

Retrieve the current recruiter's own profile.

**Auth:** Required (recruiter role)

**Response `200`:** Full profile object for the authenticated recruiter.

---

## Hiring Teams

### GET `/api/v1/recruiters/teams/`

List all hiring teams with members.

**Auth:** Required (recruiter or admin)

**Response `200`:**
```json
[
  {
    "id": "uuid",
    "name": "Engineering Hiring Team",
    "description": "Handles all engineering roles",
    "members": [
      {
        "id": "uuid",
        "recruiter": { "id": "uuid", "user": { "full_name": "John Doe" } },
        "role": "lead"
      }
    ],
    "created_at": "2025-01-01T08:00:00Z"
  }
]
```

---

### POST `/api/v1/recruiters/teams/`

Create a new hiring team.

**Auth:** Required (recruiter or admin)

**Body:**
```json
{
  "name": "Engineering Hiring Team",
  "description": "Handles all engineering roles",
  "members": ["recruiter-profile-uuid-1", "recruiter-profile-uuid-2"]
}
```

**Response `201`:** Created team object.

---

### GET `/api/v1/recruiters/teams/{id}/`

Retrieve a specific hiring team.

**Auth:** Required (recruiter or admin)

**Response `200`:** Full team object with members.

---

### PUT/PATCH `/api/v1/recruiters/teams/{id}/`

Update a hiring team.

**Auth:** Required (recruiter or admin)

**Body (PATCH — all optional):**
```json
{
  "name": "Updated Team Name",
  "members": ["recruiter-profile-uuid-1"]
}
```

**Response `200`:** Updated team object.

---

### DELETE `/api/v1/recruiters/teams/{id}/`

Delete a hiring team.

**Auth:** Required (recruiter or admin)

**Response `204`:** No content.
