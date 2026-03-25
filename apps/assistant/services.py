"""
apps/assistant/services.py

AssistantService — orchestrator for the AI assistant (RAG edition).

Key changes from the flat-context version:
  - retrieve_context() replaces load_context(): only the top-K relevant
    chunks are injected (not the whole document).
  - Full conversation history is loaded from AssistantMessage and sent to
    the LLM so the conversation is coherent across turns.
  - Session end is handled via a dedicated Celery task (end_auth_session)
    triggered from the sign-out view — not here.
"""
import logging
from typing import Optional

logger = logging.getLogger("apps.assistant")

ESCALATION_SIGNAL  = "[ESCALATE]"
HISTORY_WINDOW     = 20       # max messages to include from prior conversation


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
        dict:
          reply       : str
          escalated   : bool
          session_id  : str
        """
        from django.conf import settings

        # ── 1. Retrieve relevant knowledge chunks (RAG) ────────────────────
        from .knowledge import KnowledgeService
        knowledge_context = KnowledgeService.retrieve_context(message, user=user)

        # ── 2. Fetch live user context ─────────────────────────────────────
        live_context = cls._fetch_live_context(user)

        # ── 3. Build system prompt ─────────────────────────────────────────
        from .prompts import build_system_prompt
        system_prompt = build_system_prompt(
            user=user,
            knowledge_context=knowledge_context,
            live_context=live_context,
        )

        # ── 4. Load conversation history ───────────────────────────────────
        history_messages = cls._load_history(session_id)

        # ── 5. Invoke LLM ─────────────────────────────────────────────────
        from langchain_core.messages import HumanMessage, SystemMessage, AIMessage
        from langchain.chat_models import init_chat_model

        model_id = getattr(settings, "LLM_MODEL", "google_genai:gemini-2.5-flash")
        api_key  = getattr(settings, "GOOGLE_API_KEY", None)
        llm      = init_chat_model(model_id, api_key=api_key)

        lc_messages = [SystemMessage(content=system_prompt)]
        lc_messages.extend(history_messages)
        lc_messages.append(HumanMessage(content=message))

        response  = llm.invoke(lc_messages)
        raw_reply: str = response.content

        # ── 6. Detect escalation ───────────────────────────────────────────
        escalated = ESCALATION_SIGNAL in raw_reply
        if escalated:
            clean_reply = raw_reply.replace(ESCALATION_SIGNAL, "").strip()
            cls._create_escalation(
                session_id=session_id,
                user=user,
                question=message,
                context_snapshot={
                    "live_context":       live_context,
                    "knowledge_version":  KnowledgeService.get_version(),
                },
            )
        else:
            clean_reply = raw_reply

        # ── 7. Persist messages + update session ───────────────────────────
        cls._persist_exchange(
            session_id=session_id,
            user=user,
            user_message=message,
            assistant_reply=clean_reply,
            escalated=escalated,
            knowledge_version=KnowledgeService.get_version(),
        )

        return {
            "reply":      clean_reply,
            "escalated":  escalated,
            "session_id": session_id,
        }

    @classmethod
    def get_history(cls, session_id: str, user=None) -> list[dict]:
        """
        Return the message history for a session as a list of
        {role, content, created_at} dicts.

        Access control:
          - Visitors may only retrieve their own active session.
          - Auth users may retrieve any of their own sessions.
        """
        from .models import AssistantSession, AssistantMessage

        qs = AssistantSession.objects.filter(session_id=session_id)
        if user is not None:
            qs = qs.filter(user=user)
        else:
            qs = qs.filter(user__isnull=True, is_active=True)

        session = qs.first()
        if not session:
            return []

        messages = (
            AssistantMessage.objects
            .filter(session=session)
            .order_by("created_at")
            .values("role", "content", "created_at")
        )
        return list(messages)

    # ── History ───────────────────────────────────────────────────────────────

    @staticmethod
    def _load_history(session_id: str):
        """
        Load recent conversation history from the DB and return as LangChain
        message objects (HumanMessage / AIMessage).
        """
        from .models import AssistantSession, AssistantMessage
        from langchain_core.messages import HumanMessage, AIMessage

        session = AssistantSession.objects.filter(session_id=session_id).first()
        if not session:
            return []

        rows = (
            AssistantMessage.objects
            .filter(session=session)
            .order_by("-created_at")[:HISTORY_WINDOW]
        )
        # Reverse to chronological order
        rows = list(reversed(rows))

        lc_msgs = []
        for row in rows:
            if row.role == "user":
                lc_msgs.append(HumanMessage(content=row.content))
            else:
                lc_msgs.append(AIMessage(content=row.content))
        return lc_msgs

    # ── Session & message persistence ─────────────────────────────────────────

    @staticmethod
    def _persist_exchange(
        session_id: str,
        user,
        user_message: str,
        assistant_reply: str,
        escalated: bool,
        knowledge_version: str,
    ):
        """
        Upsert the AssistantSession and append two AssistantMessage rows
        (user turn + assistant turn) atomically.
        """
        from django.db import transaction
        from .models import AssistantSession, AssistantMessage

        user_type = AssistantSession.UserType.VISITOR
        if user is not None:
            role_map = {
                "candidate":  AssistantSession.UserType.CANDIDATE,
                "recruiter":  AssistantSession.UserType.RECRUITER,
                "admin":      AssistantSession.UserType.ADMIN,
                "super_admin":AssistantSession.UserType.ADMIN,
                "board":      AssistantSession.UserType.ADMIN,
                "interviewer":AssistantSession.UserType.ADMIN,
            }
            user_type = role_map.get(getattr(user, "role", ""), AssistantSession.UserType.VISITOR)

        try:
            with transaction.atomic():
                session, _ = AssistantSession.objects.get_or_create(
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

                AssistantMessage.objects.create(
                    session=session,
                    role=AssistantMessage.Role.USER,
                    content=user_message,
                )
                AssistantMessage.objects.create(
                    session=session,
                    role=AssistantMessage.Role.ASSISTANT,
                    content=assistant_reply,
                    escalated=escalated,
                )

        except Exception as exc:
            logger.warning(f"AssistantService: persist_exchange failed: {exc}")

    # ── Live context ──────────────────────────────────────────────────────────

    @classmethod
    def _fetch_live_context(cls, user) -> str:
        if user is None:
            return ""
        role  = getattr(user, "role", "")
        parts = []
        if role == "candidate":
            parts.extend(cls._candidate_context(user))
        elif role == "recruiter":
            parts.extend(cls._recruiter_context(user))
        elif role in ("admin", "super_admin"):
            parts.extend(cls._admin_context())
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

        except Exception as exc:
            logger.warning(f"AssistantService: admin context fetch failed: {exc}")
        return parts

    # ── Escalation ────────────────────────────────────────────────────────────

    @staticmethod
    def _create_escalation(session_id, user, question, context_snapshot):
        try:
            from .models import AssistantSession, EscalationTicket
            from apps.notifications.services import NotificationService
            from django.contrib.auth import get_user_model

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