"""
apps/assistant/knowledge.py

KnowledgeService — loads and caches the active knowledge document.

Loading priority
----------------
1. Active KnowledgeDocument row → fetch from Supabase URL (or cached_content).
2. No active document → use FALLBACK_KNOWLEDGE (embedded below).

The fallback is a comprehensive Markdown description of the SUSTAIN ATS platform
as it exists today.  Admins upload a refined version via the API; that version
replaces the fallback without any code change.

Document loading uses LangChain's UnstructuredMarkdownLoader (for local/byte
content) or a plain requests fetch for URL-based documents.  The parsed text
is injected directly into the system prompt — no vector search at this stage.
For large documents (> ~12 000 chars) the service truncates to the first
MAX_CONTEXT_CHARS characters to stay within LLM context windows.
"""
import logging
import textwrap
from typing import Optional

import requests

logger = logging.getLogger("apps.assistant")

MAX_CONTEXT_CHARS = 14_000   # ~3 500 tokens; adjust per model context window


# ─────────────────────────────────────────────────────────────────────────────
# Fallback Knowledge Base
# This document is the authoritative description of the SUSTAIN ATS platform.
# It is used when no KnowledgeDocument has been uploaded to the database yet.
# Admins should upload an updated version as the platform evolves.
# ─────────────────────────────────────────────────────────────────────────────

FALLBACK_KNOWLEDGE = textwrap.dedent("""
# SUSTAIN ATS — Platform Knowledge Base
**Version:** 1.0 (bootstrap fallback — replace via admin upload)
**Programme:** Scaling Up STEM Talent from Africa in Europe (SUSTAIN Europe)
**Organisation:** Seefar Foundation | EU-Funded

---

## 1. System Overview

SUSTAIN ATS is a full-stack Applicant Tracking System purpose-built for the
SUSTAIN Europe programme, which connects African STEM professionals from Nigeria
to employment opportunities in Germany and Ireland.

The platform has two tightly coupled components:

- **Backend (Django / DRF)** — REST API + WebSocket server hosted on Google Cloud Run.
  Uses Supabase for authentication (JWT) and file storage.  PostgreSQL with pgvector
  for AI matching.  Celery + Redis for async tasks.
- **Frontend (Next.js 16)** — Server-rendered React app.  Communicates with the
  backend via a BFF (Backend-for-Frontend) proxy that forwards httpOnly cookies —
  tokens never touch client-side JS.

---

## 2. User Roles

| Role | Description |
|---|---|
| **Visitor** | Unauthenticated user.  Can browse public job listings and use the AI assistant for programme info. |
| **Candidate** | Authenticated STEM professional.  Applies to jobs, tracks application stages, completes assessments. |
| **Recruiter** | Hiring manager.  Creates job posts, reviews applications, advances pipeline stages, approves final candidates. |
| **Interviewer** | External interviewer / consulting firm.  Conducts and scores live interviews, submits feedback. |
| **Admin** | Platform administrator.  Manages all users, audit logs, system configuration, notifications, email. |
| **Board** | Read-only board member.  Views analytics dashboards, diversity and financial impact reports. |
| **Super Admin** | Full Django superuser — unrestricted platform access including Django admin panel. |

---

## 3. Authentication Flow

1. User registers via `/sign-up/candidate` or `/sign-up/recruiter` (separate flows).
2. Supabase handles credential management (password hashing, email verification, MFA).
3. On login (`POST /api/v1/accounts/login/`), Django issues two httpOnly cookies:
   - `access_token` — JWT, 1-hour lifetime.
   - `refresh_token` — 7-day lifetime.
   - `session_exp` — non-httpOnly UNIX timestamp the frontend reads to trigger proactive refresh.
4. Every API request reads the `access_token` cookie (or `Authorization: Bearer` header).
5. Token refresh: `POST /api/v1/accounts/token/refresh/` reads the `refresh_token` cookie;
   writes fresh cookies in the response.
6. Logout: `POST /api/v1/accounts/logout/` deletes both cookies server-side and revokes
   the Supabase session.

**Access boundaries:** All protected pages live under `/candidate/[id]/`, `/recruiter/[id]/`,
`/admin/[id]/`, `/interviewer/[id]/`, `/board/[id]/`.  The Next.js middleware enforces
role-matched routing — a candidate cannot access a recruiter's dashboard URL.

---

## 4. Candidate Workflow

### 4.1 Registration
- Navigate to `/sign-up/candidate`.
- Fill in personal details + email + password.
- Supabase sends a verification email.  Account becomes fully active after verification.

### 4.2 Profile
- After first login, candidates are directed to `/candidate/[id]/profile`.
- The profile has these sections (all editable in-place):
  - **Basic info** — headline, bio, phone, location, website, LinkedIn, GitHub.
  - **Skills** — name + proficiency level (beginner / intermediate / advanced / expert) + years.
  - **Work Experience** — title, company, location, start/end date, description.
  - **Education** — school, degree, field of study, start/end year.
  - **Projects** — name, link, description.
  - **Certifications** — name, issuer, year.
  - **Languages** — language + proficiency (native / fluent / advanced / intermediate / basic).
- `profile_completed` flag is set when the profile meets the minimum completeness threshold.
  **AI matching only activates when `profile_completed = true`.**

### 4.3 CV / Document Upload
- Candidates upload their CV (PDF) from the Profile page → Document section.
- Upload goes to Supabase storage; the URL is saved to `CandidateProfile.resume_url`.
- A Celery task (`generate_harmonized_cv`) automatically runs after upload or profile save.
  It uses the LLM to generate an ATS-optimised harmonized CV stored at `harmonized_cv_url`.
- Cover letters are uploaded similarly to `CandidateProfile.cover_letter_url`.

### 4.4 Job Browsing
- Public job board at `/jobs` — visible to all users including visitors.
- Authenticated candidates see an AI **Match Score** badge on each job card (0–100%).
  Clicking the badge opens the Match Detail Modal, showing:
  - Semantic similarity score
  - Cross-encoder relevance score
  - Final weighted ranking score
  - AI justification, strengths, and gaps
- The **Recommended** tab (candidates only) shows jobs ranked by match score.
- Filters: search, status, location, job type, department, sort order.

### 4.5 Applying to a Job
- Click **Apply Now** on any Active job card or the job detail modal.
- The Quick Apply Modal opens — candidate can add a cover letter note.
- On submit: `POST /api/v1/applications/` creates the application in `applied` stage.
- A notification is sent to the recruiter (`new_application`).
- The candidate's `/candidate/[id]/applications` page lists all their applications.

### 4.6 Application Stage Journey (5 Phases)
Applications progress linearly through these stages (recruiter or admin advances them):

| Stage | Label | Description |
|---|---|---|
| `applied` | Applied | Initial submission. Recruiter reviews. |
| `screening` | CV Screening (Phase 1) | Recruiter reviews CV and profile. |
| `background` | Background Check (Phase 2) | Automated education + employment verification. |
| `assessment` | Written Assessment (Phase 3) | AI-generated written questions; candidate submits answers. |
| `video_intro` | Self Introduction (Phase 4) | Candidate records a short self-introduction video (upload via application). |
| `interview` | Live Interview (Phase 5) | Scheduled live interview with an interviewer. |
| `offer` | Offer Extended | Recruiter extends a formal job offer. |
| `hired` | Hired | Candidate accepts. Onboarding is initiated. |
| `rejected` | Rejected | Application rejected at any stage. |

Stage transitions are strictly enforced — only the defined sequence is allowed.

### 4.7 Background Check (Phase 2)
- Triggered automatically when an application is advanced to `background` stage.
- The system verifies education and employment history from the candidate's profile.
- Sub-checks: education (school/degree/dates) and employment (company/title/dates).
- Results: `pending` → `in_progress` → `verified` / `failed` / `manual_review`.
- If the candidate later edits their profile data (education or work experience), the
  relevant sub-check resets to `pending` (hash invalidation).

### 4.8 Assessment (Phase 3)
- An AI-generated question bank is created for the application's interview process.
- The candidate receives written questions to answer within a deadline.
- Assessment results are scored (AI score + human score).

### 4.9 Self-Introduction Video (Phase 4)
- Candidate uploads a short video (`video_type=intro`) via `POST /api/v1/applications/{id}/videos/`.
- Video uploads are only permitted when `application.stage` is `video_intro` or `assessment`.
- AI may generate a transcript and score; a human reviewer marks it as reviewed.

### 4.10 Live Interview (Phase 5)
- An interviewer is assigned to the application.
- Interview slots are proposed; the candidate selects a slot.
- Notifications: `interview_scheduled`, `interview_reminder`, `slot_selected`.
- Interviewer submits a human score + feedback after the interview.
- Final score: 45% AI score + 55% human score.

### 4.11 Offer & Onboarding
- If hired, an `OnboardingProcess` is created linked to the application.
- Onboarding tasks are assigned (visa, travel, documentation, IT setup, orientation).
- Notifications: `onboarding_initiated`, `onboarding_task_assigned`.

---

## 5. Job Lifecycle (Recruiter)

### 5.1 Creating a Job
- Recruiter navigates to `/recruiter/[id]/jobs` → clicks **Post a Job**.
- A Create Job Sheet form opens.  Required fields: title, description, company, job type,
  experience level.  Optional: location, salary range, deadline, skills, benefits, responsibilities.
- On save: `POST /api/v1/jobs/` creates the `JobPost`.  `is_published=false` initially (Draft).
- Job statuses (derived by frontend from backend fields):
  - **Draft** — not yet published.
  - **Active** — `is_active=true`, `is_published=true`.
  - **Paused** — `is_active=false`, `is_published=true`.
  - **Closed** — past deadline or manually closed.

### 5.2 AI Matching
- When a job is published, a Celery task embeds the job description using a sentence-transformer.
- The embedding is stored in `JobPost.embedding` (pgvector).
- The matching pipeline runs against all candidate profiles with embeddings:
  1. Cosine similarity search (pgvector HNSW index).
  2. Cross-encoder reranking.
  3. LLM review: generates justification, strengths, gaps, recommendation.
- Results stored in `JobMatchScore` — one row per (candidate, job) pair.
- Candidates with `profile_completed=true` and an up-to-date embedding are matched.

---

## 6. Recruiter Workflow

### 6.1 Dashboard
- `/recruiter/[id]` — overview of recent applications, pipeline summary, active jobs.

### 6.2 Applications
- `/recruiter/[id]/applications` — all applications to the recruiter's jobs.
- Filters: job, stage, search by candidate name/email.
- Actions per application: advance stage, reject, approve (RecruiterApproval), add notes.

### 6.3 Candidates
- `/recruiter/[id]/candidates` — read-only candidate profiles.
- AI match scores are visible per candidate-job pairing.

### 6.4 Jobs
- `/recruiter/[id]/jobs` — manage all job posts (create, edit, publish, pause, close, delete).

### 6.5 Messaging
- `/recruiter/[id]/messages` — direct messaging with candidates.
- Chat rooms are created via `ChatRoom` model; messages are real-time via WebSocket.

### 6.6 Interview Management
- `/recruiter/[id]/interviews` — schedule and track interviews.
- Interviewers are assigned to applications at the INTERVIEW stage.

---

## 7. Interviewer Workflow

- `/interviewer/[id]` — dashboard.
- `/interviewer/[id]/interviews` — assigned interviews.
- `/interviewer/[id]/assessments` — written assessment reviews.
- `/interviewer/[id]/candidates` — candidate profiles (read-only, scoped to assigned applications).
- `/interviewer/[id]/feedback` — submit interview scores and feedback.
- Final scores feed into `InterviewProcess.ai_score` + `InterviewProcess.human_score`.

---

## 8. Admin Workflow

- `/admin/[id]` — full platform dashboard.
- `/admin/[id]/users` — manage all user accounts (create, activate, deactivate, change role).
- `/admin/[id]/jobs` — full job post management.
- `/admin/[id]/applications` — full application pipeline with all filters.
- `/admin/[id]/analytics` — platform-wide analytics.
- `/admin/[id]/notifications` — send targeted notifications to users or roles.
- `/admin/[id]/email` — send email communications.
- `/admin/[id]/audit-logs` — immutable audit trail of all stage changes and system events.
- `/admin/[id]/system-config` — platform configuration.
- `/admin/[id]/interviewer-companies` — manage interviewer consulting firms.

---

## 9. Notification System

Notifications are delivered via three channels simultaneously (subject to per-user preferences):
- **In-app (WebSocket)** — real-time, shown in the notification bell.
- **Email** — via SMTP, optionally batched as a daily digest.
- **Browser Push** — Web Push API for browser notifications.

Key notification types:
| Type | Triggered when |
|---|---|
| `application_received` | Candidate submits an application |
| `stage_advanced` | Application moves to the next stage |
| `application_rejected` | Application is rejected |
| `offer_extended` | Recruiter extends an offer |
| `application_hired` | Candidate is marked as hired |
| `interview_scheduled` | Interview is scheduled |
| `interview_reminder` | Upcoming interview reminder |
| `slot_selected` | Candidate selects an interview slot |
| `new_job_match` | A new high-score job match is found |
| `new_application` | Recruiter receives a new application |
| `onboarding_initiated` | Post-hire onboarding starts |
| `admin_message` | Admin sends a direct platform message |

Users can configure per-type preferences (enable/disable each channel per notification type).
Email frequency options: immediately, daily digest, weekly digest, never.

---

## 10. Real-Time Messaging (Chat)

- Candidate ↔ Recruiter direct messaging via `ChatRoom`.
- WebSocket connection at `/ws/chat/<room_id>/`.
- Rooms are automatically created when a recruiter initiates contact or when
  an application is processed.
- Unread message count shown in the Messages sidebar item.

---

## 11. AI Features

| Feature | How it works |
|---|---|
| **Candidate–Job Matching** | Profile + job embeddings via sentence-transformer; similarity + cross-encoder reranking; LLM justification |
| **Harmonized CV Generation** | LLM rewrites candidate's profile data into an ATS-optimized CV (PDF) |
| **Interview Question Bank** | LLM generates written + verbal questions per job role |
| **AI Assessment Scoring** | AI scores written assessment submissions |
| **Video AI Scoring** | AI score + transcript on self-intro videos |
| **AI Assistant (Chatbot)** | LangChain + LLM; role-aware; uses this knowledge document as context |

---

## 12. Navigation Quick Reference

| Where to go | URL pattern |
|---|---|
| Public job board | `/jobs` |
| Sign in | `/sign-in` |
| Register (candidate) | `/sign-up/candidate` |
| Register (recruiter) | `/sign-up/recruiter` |
| Reset password | `/reset-password` |
| Candidate dashboard | `/candidate/[id]` |
| Candidate profile | `/candidate/[id]/profile` |
| Candidate applications | `/candidate/[id]/applications` |
| Candidate jobs | `/candidate/[id]/jobs` |
| Candidate interviews | `/candidate/[id]/interviews` |
| Candidate messages | `/candidate/[id]/messages` |
| Candidate notifications | `/candidate/[id]/notifications` |
| Candidate settings | `/candidate/[id]/settings` |
| Recruiter dashboard | `/recruiter/[id]` |
| Recruiter jobs | `/recruiter/[id]/jobs` |
| Recruiter applications | `/recruiter/[id]/applications` |
| Recruiter candidates | `/recruiter/[id]/candidates` |
| Recruiter interviews | `/recruiter/[id]/interviews` |
| Recruiter analytics | `/recruiter/[id]/analytics` |
| Admin panel | `/admin/[id]` |
| Interviewer dashboard | `/interviewer/[id]` |
| Board dashboard | `/board/[id]` |

---

## 13. Common Troubleshooting

| Issue | Likely cause | Resolution |
|---|---|---|
| "I can't log in" | Wrong credentials / unverified email | Check Supabase verification email in inbox/spam; try reset-password |
| "My match score is 0 or missing" | Profile not completed; embedding not yet computed | Complete all profile sections; wait up to 5 minutes after saving |
| "Apply Now button not showing" | Job status is not Active; user not logged in as candidate | Check job status badge; ensure correct role account is active |
| "I uploaded my CV but nothing happened" | Large file / wrong format | Use PDF format; max recommended 5 MB; check profile page after 30 sec |
| "I can't advance the application stage" | Invalid transition or missing permissions | Only recruiters/admins can advance; transitions must follow the defined sequence |
| "Notifications are not arriving" | Preferences disabled or email in spam | Check `/candidate/[id]/settings` notification preferences |
| "Chat is not loading" | WebSocket disconnected | Refresh the page; check internet connection |
| "Background check failed" | Education/employment data incomplete or unverifiable | Ensure all education and work experience entries are accurate and complete |

---

## 14. Escalation

If a user's issue cannot be resolved through the platform or assistant:
- Users can request human support via the chat assistant's escalation flow.
- An EscalationTicket is created and admin staff are notified with HIGH priority.
- For urgent issues, users can email the Seefar Foundation support team directly.

---
""").strip()


# ─────────────────────────────────────────────────────────────────────────────
# KnowledgeService
# ─────────────────────────────────────────────────────────────────────────────

class KnowledgeService:
    """
    Loads and caches the active knowledge document for the LLM.

    Usage
    -----
        text = KnowledgeService.load_context()
        # Inject `text` into the LLM system prompt.
    """

    # Module-level cache — cleared when a new document is activated
    _cached_text:    Optional[str] = None
    _cached_version: Optional[str] = None

    @classmethod
    def load_context(cls) -> str:
        """
        Return the active knowledge document as plain text.

        1. If the module cache is warm, return it immediately.
        2. Try to load the active KnowledgeDocument from the database.
        3. If the DB row has cached_content, use it.
        4. Otherwise fetch from document_url, update cached_content in DB,
           and warm the module cache.
        5. If no active document exists, return FALLBACK_KNOWLEDGE.
        """
        if cls._cached_text:
            return cls._cached_text

        try:
            from .models import KnowledgeDocument
            doc = KnowledgeDocument.objects.filter(is_active=True).order_by("-created_at").first()
            if doc:
                text = doc.cached_content or cls._fetch_and_cache(doc)
                cls._cached_text    = text[:MAX_CONTEXT_CHARS]
                cls._cached_version = doc.version
                return cls._cached_text
        except Exception as exc:
            logger.warning(f"KnowledgeService: DB load failed, using fallback. {exc}")

        cls._cached_text    = FALLBACK_KNOWLEDGE[:MAX_CONTEXT_CHARS]
        cls._cached_version = "fallback"
        return cls._cached_text

    @classmethod
    def invalidate_cache(cls) -> None:
        """Call this after a new document is activated."""
        cls._cached_text    = None
        cls._cached_version = None
        logger.info("KnowledgeService: cache invalidated.")

    @classmethod
    def activate(cls, doc_id: str, activated_by=None) -> "KnowledgeDocument":
        """
        Set a document as active, deactivating any previously active document.
        Clears the module cache so the next request reloads.
        """
        from .models import KnowledgeDocument
        from django.db import transaction

        with transaction.atomic():
            KnowledgeDocument.objects.filter(is_active=True).update(is_active=False)
            doc = KnowledgeDocument.objects.get(id=doc_id)
            doc.is_active      = True
            doc.cached_content = ""   # force fresh fetch on next request
            doc.save(update_fields=["is_active", "cached_content", "updated_at"])

        cls.invalidate_cache()
        logger.info(f"KnowledgeService: activated document '{doc.title}' v{doc.version}")
        return doc

    @classmethod
    def get_version(cls) -> str:
        return cls._cached_version or "unknown"

    # ── Private helpers ────────────────────────────────────────────────────────

    @classmethod
    def _fetch_and_cache(cls, doc) -> str:
        """
        Fetch the document from its Supabase URL and cache the content in the DB row.
        Falls back to FALLBACK_KNOWLEDGE on any error.
        """
        try:
            text = cls._fetch_from_url(doc.document_url)
            doc.cached_content = text[:MAX_CONTEXT_CHARS]
            doc.save(update_fields=["cached_content", "updated_at"])
            logger.info(f"KnowledgeService: fetched and cached '{doc.title}' ({len(text)} chars)")
            return text
        except Exception as exc:
            logger.error(f"KnowledgeService: fetch from URL failed: {exc}")
            return FALLBACK_KNOWLEDGE

    @staticmethod
    def _fetch_from_url(url: str) -> str:
        """
        Download and parse a document from a URL.

        Uses LangChain's UnstructuredMarkdownLoader when the content-type is
        Markdown, otherwise falls back to plain text decoding.
        """
        response = requests.get(url, timeout=15)
        response.raise_for_status()
        content_type = response.headers.get("content-type", "")

        if "markdown" in content_type or url.endswith(".md"):
            try:
                # LangChain loader — parses markdown structure
                import tempfile, os
                from langchain_community.document_loaders import UnstructuredMarkdownLoader

                with tempfile.NamedTemporaryFile(
                    suffix=".md", delete=False, mode="wb"
                ) as f:
                    f.write(response.content)
                    tmp_path = f.name
                try:
                    loader = UnstructuredMarkdownLoader(tmp_path)
                    docs   = loader.load()
                    return "\n\n".join(d.page_content for d in docs)
                finally:
                    os.unlink(tmp_path)
            except Exception as exc:
                logger.warning(f"UnstructuredMarkdownLoader failed, using raw text: {exc}")

        # Plain text fallback
        return response.text
