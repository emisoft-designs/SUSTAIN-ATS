"""
apps/assistant/services.py

AssistantService — the central orchestrator for the AI assistant.

Responsibilities
----------------
1. Build the user-specific live context (read-only DB queries).
2. Load the knowledge document via KnowledgeService.
3. Assemble the full system prompt via prompts.build_system_prompt().
4. Invoke the LLM via LangChain.
5. Detect escalation signals in the response and create EscalationTicket.
6. Persist the session and increment message count.
7. Return the assistant's reply.

This service intentionally does NOT handle HTTP — that belongs in the view.
"""
import logging
from typing import Optional

logger = logging.getLogger("apps.assistant")

ESCALATION_SIGNAL = "[ESCALATE]"


class AssistantService:

    @classmethod
    def reply(
        cls,
        *,
        message: str,
        session_id: str,
        user=None,
    ) -> dict:
        """
        Generate an assistant reply for a given message.

        Returns
        -------
        dict with keys:
          reply       : str   — the assistant's response text
          escalated   : bool  — True if an escalation was triggered
          session_id  : str
        """
        from django.conf import settings

        # ── Load knowledge context ─────────────────────────────────────────────
        from .knowledge import KnowledgeService
        knowledge_text = KnowledgeService.load_context()

        # ── Fetch live user context ────────────────────────────────────────────
        live_context = cls._fetch_live_context(user)

        # ── Build system prompt ────────────────────────────────────────────────
        from .prompts import build_system_prompt
        system_prompt = build_system_prompt(
            user=user,
            knowledge_context=knowledge_text,
            live_context=live_context,
        )

        # ── Invoke LLM ────────────────────────────────────────────────────────
        from langchain_core.messages import HumanMessage, SystemMessage
        from langchain.chat_models import init_chat_model

        model_id = getattr(settings, "LLM_MODEL", "google_genai:gemini-2.5-flash")
        api_key  = getattr(settings, "GOOGLE_API_KEY", None)
        llm      = init_chat_model(model_id, api_key=api_key)

        response = llm.invoke([
            SystemMessage(content=system_prompt),
            HumanMessage(content=message),
        ])
        raw_reply: str = response.content

        # ── Detect escalation ─────────────────────────────────────────────────
        escalated = ESCALATION_SIGNAL in raw_reply
        if escalated:
            # Strip the signal token from the user-visible reply
            clean_reply = raw_reply.replace(ESCALATION_SIGNAL, "").strip()
            cls._create_escalation(
                session_id=session_id,
                user=user,
                question=message,
                context_snapshot={
                    "live_context": live_context,
                    "knowledge_version": KnowledgeService.get_version(),
                },
            )
        else:
            clean_reply = raw_reply

        # ── Persist / update session ───────────────────────────────────────────
        cls._update_session(
            session_id=session_id,
            user=user,
            escalated=escalated,
            knowledge_version=KnowledgeService.get_version(),
        )

        return {
            "reply":      clean_reply,
            "escalated":  escalated,
            "session_id": session_id,
        }

    # ── Live context ──────────────────────────────────────────────────────────

    @classmethod
    def _fetch_live_context(cls, user) -> str:
        """
        Build a compact, read-only context block from the database.
        Scoped strictly to what the user's role permits.
        Returns an empty string for unauthenticated visitors.
        """
        if user is None:
            return ""

        role  = getattr(user, "role", "")
        parts = []

        if role == "candidate":
            parts.extend(cls._candidate_context(user))
        elif role in ("recruiter",):
            parts.extend(cls._recruiter_context(user))
        elif role in ("admin", "super_admin"):
            parts.extend(cls._admin_context())
        # interviewer / board — no live context fetched; knowledge doc is sufficient

        return "\n\n".join(parts)

    @staticmethod
    def _candidate_context(user) -> list:
        parts = []
        try:
            from apps.candidates.models import CandidateProfile
            from apps.applications.models import Application

            profile = CandidateProfile.objects.filter(user=user).first()
            if profile:
                completion = "complete" if profile.profile_completed else "incomplete"
                parts.append(
                    f"Profile: {user.first_name} {user.last_name} | "
                    f"Headline: {profile.headline or 'not set'} | "
                    f"Location: {profile.location or 'not set'} | "
                    f"Status: profile {completion} | "
                    f"Open to work: {'yes' if profile.is_open_to_work else 'no'}"
                )

            apps = (
                Application.objects
                .filter(candidate=user)
                .select_related("job")
                .order_by("-created_at")[:5]
            )
            if apps.exists():
                lines = [
                    f"  - {a.job.title} at {a.job.company_name or 'N/A'} "
                    f"| stage: {a.stage} | status: {a.status}"
                    for a in apps
                ]
                parts.append("Recent applications (latest 5):\n" + "\n".join(lines))
            else:
                parts.append("Applications: none submitted yet.")

        except Exception as exc:
            logger.warning(f"AssistantService: candidate context fetch failed: {exc}")
        return parts

    @staticmethod
    def _recruiter_context(user) -> list:
        parts = []
        try:
            from apps.applications.models import Application
            from apps.jobs.models import JobPost
            from django.db.models import Count

            active_jobs = JobPost.objects.filter(
                recruiter=user, is_active=True, is_published=True
            ).count()
            parts.append(f"Active published jobs: {active_jobs}")

            stage_counts = (
                Application.objects
                .filter(job__recruiter=user)
                .values("stage")
                .annotate(n=Count("id"))
                .order_by("stage")
            )
            if stage_counts.exists():
                lines = [f"  {s['stage']}: {s['n']} application(s)" for s in stage_counts]
                parts.append("Pipeline summary:\n" + "\n".join(lines))

        except Exception as exc:
            logger.warning(f"AssistantService: recruiter context fetch failed: {exc}")
        return parts

    @staticmethod
    def _admin_context() -> list:
        parts = []
        try:
            from apps.applications.models import Application
            from apps.jobs.models import JobPost
            from apps.users.models import Account
            from django.db.models import Count

            total_users = Account.objects.filter(is_active=True).count()
            active_jobs = JobPost.objects.filter(is_active=True, is_published=True).count()
            total_apps  = Application.objects.count()
            parts.append(
                f"Platform overview: {total_users} active users | "
                f"{active_jobs} active jobs | {total_apps} total applications"
            )

            stage_counts = (
                Application.objects
                .values("stage")
                .annotate(n=Count("id"))
                .order_by("stage")
            )
            if stage_counts.exists():
                lines = [f"  {s['stage']}: {s['n']}" for s in stage_counts]
                parts.append("Pipeline totals:\n" + "\n".join(lines))

        except Exception as exc:
            logger.warning(f"AssistantService: admin context fetch failed: {exc}")
        return parts

    # ── Session management ────────────────────────────────────────────────────

    @staticmethod
    def _update_session(session_id: str, user, escalated: bool, knowledge_version: str):
        try:
            from .models import AssistantSession

            user_type = "visitor"
            if user is not None:
                role = getattr(user, "role", "")
                if role == "candidate":
                    user_type = AssistantSession.UserType.CANDIDATE
                elif role in ("recruiter",):
                    user_type = AssistantSession.UserType.RECRUITER
                elif role in ("admin", "super_admin", "board", "interviewer"):
                    user_type = AssistantSession.UserType.ADMIN
                else:
                    user_type = AssistantSession.UserType.VISITOR

            session, created = AssistantSession.objects.get_or_create(
                session_id=session_id,
                defaults={
                    "user":              user,
                    "user_type":         user_type,
                    "knowledge_version": knowledge_version,
                },
            )
            session.message_count += 1
            if escalated:
                session.escalated = True
            session.save(update_fields=["message_count", "escalated", "updated_at"])

        except Exception as exc:
            logger.warning(f"AssistantService: session update failed: {exc}")

    # ── Escalation ────────────────────────────────────────────────────────────

    @staticmethod
    def _create_escalation(
        session_id: str,
        user,
        question: str,
        context_snapshot: dict,
    ):
        """
        Persist an EscalationTicket and notify admin staff.
        Failures are logged but never raised — escalation must not break the chat flow.
        """
        try:
            from .models import AssistantSession, EscalationTicket
            from apps.notifications.services import NotificationService

            session = AssistantSession.objects.filter(session_id=session_id).first()
            if not session:
                return

            ticket = EscalationTicket.objects.create(
                session=session,
                user=user,
                reason=EscalationTicket.Reason.CANNOT_ANSWER,
                original_question=question,
                context_snapshot=context_snapshot,
                user_email=getattr(user, "email", ""),
            )

            # Notify admin team (HIGH priority)
            from django.contrib.auth import get_user_model
            User = get_user_model()
            admins = User.objects.filter(role__in=["admin", "super_admin"], is_active=True)
            for admin in admins:
                NotificationService.send(
                    user_id=str(admin.id),
                    notification_type="admin_message",
                    title="Assistant Escalation — Human Support Requested",
                    message=(
                        f"A user requested human support via the AI assistant.\n"
                        f"Question: {question[:200]}\n"
                        f"Ticket ID: {ticket.id}"
                    ),
                    data={"ticket_id": str(ticket.id), "session_id": session_id},
                    priority="high",
                )

            logger.info(f"AssistantService: escalation ticket {ticket.id} created.")

        except Exception as exc:
            logger.error(f"AssistantService: escalation creation failed: {exc}", exc_info=True)
