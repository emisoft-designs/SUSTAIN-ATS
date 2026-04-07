"""
apps/candidates/tasks.py
CV processing pipeline is in process_cv_with_llm() at the bottom of this file.

The Celery task run_background_check is the ONLY place that crosses the
candidates ↔ applications boundary.

Flow
────
1. Resolve candidate and (optional) application from IDs.
2. Call BackgroundCheckService.run_checks() — profile-only, no app awareness.
3. Read the returned verification status.
4. If an application_id was provided AND the check passed:
     → call ApplicationService.on_verification_passed() to handle
       is_cleared propagation and stage advancement.
5. Send a notification to the candidate about the outcome.

No other file in apps/candidates/ imports from apps/applications/.
"""
import logging
from celery import shared_task

from django.contrib.auth import get_user_model

# NOTE: All cross-app imports are intentionally deferred to task function bodies
# to prevent circular imports and AppRegistryNotReady errors at Celery worker startup.

logger = logging.getLogger('apps.candidates')


@shared_task(bind=True, max_retries=3, default_retry_delay=60)
def compute_matches_for_candidate(self, candidate_id: str):
    """Compute AI match scores against all active, published jobs."""
    try:
        from django.contrib.auth import get_user_model
        from apps.jobs.models import JobPost
        from apps.matching.tasks import compute_job_match

        candidate = get_user_model().objects.get(id=candidate_id)
        jobs = JobPost.objects.filter(is_active=True, is_published=True).only('id')
        count = 0
        for job in jobs.iterator():
            # iterator() avoids loading all jobs into memory
            compute_job_match.delay(str(candidate.id), str(job.id))
            count += 1
        logger.info(
            f"compute_matches_for_candidate: queued {count} matches "
            f"for candidate {candidate_id}"
        )
    except Exception as exc:
        logger.error(f"compute_matches_for_candidate failed: {exc}", exc_info=True)
        self.retry(exc=exc)


@shared_task(bind=True, max_retries=3, default_retry_delay=120)
def run_background_check(
    self,
    candidate_id: str,
    application_id: str = None,
    triggered_by: str   = 'system',
    force: bool         = False,
):
    """
    Run the profile-level background check for a candidate, then hand off
    to ApplicationService if an application context was provided.

    Parameters
    ──────────
    candidate_id    UUID of the User (candidate).
    application_id  UUID of the Application that triggered this check.
                    When provided and the check passes, ApplicationService
                    handles is_cleared propagation and stage advancement.
    triggered_by    Audit label stored in VerificationCheckLog.
    force           Re-run ALL sub-checks even if already VERIFIED.
    """
    from django.contrib.auth import get_user_model
    from apps.candidates.services import BackgroundCheckService

    User = get_user_model()

    # ── Resolve candidate ─────────────────────────────────────────────────────
    try:
        candidate = User.objects.get(id=candidate_id)
    except User.DoesNotExist:
        logger.error(f"run_background_check: candidate {candidate_id} not found — aborting.")
        return

    # ── Resolve application (optional) ───────────────────────────────────────
    application = None
    if application_id:
        try:
            from apps.applications.models import Application
            application = Application.objects.select_related('candidate', 'job').get(
                id=application_id
            )
        except Exception as exc:
            logger.warning(
                f"run_background_check: application {application_id} not found: {exc}"
            )

    try:
        # ── Run checks (profile-only; no application awareness) ───────────────
        verification = BackgroundCheckService.run_checks(
            candidate=candidate,
            triggered_by=triggered_by,
            force=force,
        )

        # ── Hand off to ApplicationService if context provided ────────────────
        if application is not None:
            _handle_application_outcome(application, verification, triggered_by)

        # ── Notify candidate ──────────────────────────────────────────────────
        _send_result_notification(candidate_id, verification)

        logger.info(
            f"run_background_check complete: candidate={candidate_id} "
            f"status={verification.overall_status}"
        )

    except Exception as exc:
        logger.error(
            f"run_background_check failed for {candidate_id}: {exc}", exc_info=True
        )
        self.retry(exc=exc)


# ── Cross-app handoff (task-private) ─────────────────────────────────────────

def _handle_application_outcome(application, verification, triggered_by: str):
    """
    After the check completes, ask ApplicationService to handle whatever
    needs to happen on the application side.  This is the ONLY place in
    apps/candidates/ that calls into apps/applications/.
    """
    from apps.applications.services import ApplicationService
    try:
        ApplicationService.on_verification_result(
            application=application,
            verification=verification,
            triggered_by=triggered_by,
        )
    except Exception as exc:
        logger.error(
            f"_handle_application_outcome failed for application {application.id}: {exc}",
            exc_info=True,
        )


# ── Candidate notification (task-private) ────────────────────────────────────

def _send_result_notification(candidate_id: str, verification):
    """Fire a notification to the candidate about the check outcome."""
    try:
        from apps.notifications.tasks import send_notification

        if verification.is_fully_verified:
            send_notification.delay(
                user_id=candidate_id,
                notification_type='stage_advanced',
                title='Background Check Passed',
                message=(
                    'Your education and employment details have been verified successfully.'
                ),
                data={'verification_id': str(verification.id)},
            )

        elif verification.overall_status == 'failed':
            send_notification.delay(
                user_id=candidate_id,
                notification_type='background_check_failed',
                title='Background Check — Action Required',
                message=(
                    'We could not verify some of your profile information. '
                    'Please review and update your education and work experience.'
                ),
                data={
                    'verification_id':   str(verification.id),
                    'education_status':  verification.education_status,
                    'education_notes':   verification.education_notes,
                    'employment_status': verification.employment_status,
                    'employment_notes':  verification.employment_notes,
                },
                priority='high',
            )

        elif verification.overall_status == 'manual_review':
            from apps.notifications.services import NotificationService
            NotificationService.send_to_role(
                role='recruiter',
                notification_type='system_notice',
                title='Background Check — Manual Review Required',
                message='A candidate requires manual verification review.',
                data={
                    'candidate_id':    candidate_id,
                    'verification_id': str(verification.id),
                },
                priority='high',
            )

    except Exception as exc:
        logger.warning(f"_send_result_notification failed for {candidate_id}: {exc}")



# ─────────────────────────────────────────────────────────────────────────────
# CV processing pipeline
# ─────────────────────────────────────────────────────────────────────────────

@shared_task(bind=True, max_retries=2, default_retry_delay=30)
def process_cv_with_llm(self, user_id: str, file_url: str):
    """
    Download an uploaded CV and use Google Gemini to extract structured profile
    data, then populate the candidate's profile tables.

    Progress updates are pushed to the browser via Django Channels
    (group: cv_processing_{user_id}).
    """
    from django.contrib.auth import get_user_model
    User = get_user_model()

    try:
        candidate = User.objects.get(id=user_id)
    except User.DoesNotExist:
        logger.error(f"process_cv_with_llm: user {user_id} not found.")
        return

    try:
        _cv_progress(user_id, 5,  'downloading', 'Starting CV analysis...')

        import requests as http_req
        resp = http_req.get(file_url, timeout=30)
        resp.raise_for_status()
        file_bytes = resp.content

        if not file_bytes:
            _cv_progress(user_id, 0, 'error', 'Downloaded file is empty.')
            return

        _cv_progress(user_id, 20, 'analyzing', 'Loading your CV...')

        try:
            profile = candidate.candidate_profile
        except Exception:
            _cv_progress(user_id, 0, 'error',
                         'Profile not found. Please create a profile first.')
            return

        _cv_progress(user_id, 35, 'analyzing', 'AI is reading your CV...')

        extracted = _extract_cv_with_llm(file_bytes, profile)

        if not extracted:
            _cv_progress(user_id, 0, 'error',
                         'Could not extract data from your CV. '
                         'Please ensure it is a readable PDF or DOCX file.')
            _notify_cv_failure(
                user_id,
                reason=(
                    'We could not read your CV. '
                    'Please ensure it is a standard PDF or DOCX file (not a scanned image). '
                    'You can re-upload from your profile page.'
                ),
            )
            return

        _cv_progress(user_id, 65, 'populating', 'Updating your profile...')

        _populate_profile_from_cv(profile, extracted)

        _cv_progress(user_id, 88, 'finalizing', 'Finalizing your profile...')

        try:
            from apps.matching.tasks import generate_candidate_embedding
            generate_candidate_embedding.delay(str(profile.id))
        except Exception:
            pass

        # Generate harmonized CV now that the profile is fully populated from the CV.
        # This is intentionally done here (not in the view) so the harmonized CV
        # reflects the newly extracted skills, experiences, and education.
        try:
            generate_harmonized_cv.delay(user_id)
        except Exception:
            pass

        _cv_progress(user_id, 100, 'complete',
                     'Profile updated from your CV! Review and refine the imported information.')

        # Notify the candidate that their profile has been updated.
        try:
            from apps.notifications.tasks import send_notification
            send_notification.delay(
                user_id=user_id,
                notification_type='profile_updated',
                title='CV Processed Successfully',
                message=(
                    'Your CV has been analysed and your profile has been updated. '
                    'Review the imported information and make any corrections.'
                ),
                data={'file_url': file_url},
            )
        except Exception as notify_exc:
            logger.warning(f"process_cv_with_llm: success notification failed: {notify_exc}")

        logger.info(f"process_cv_with_llm: completed for user {user_id}")

    except Exception as exc:
        logger.error(
            f"process_cv_with_llm failed for user {user_id}: {exc}", exc_info=True
        )
        _cv_progress(user_id, 0, 'error',
                     'Processing failed. Please try uploading your CV again.')
        _notify_cv_failure(
            user_id,
            reason=(
                'CV processing encountered an unexpected error. '
                'Your uploaded file is safe — please try again from your profile page. '
                'If the problem persists, contact support.'
            ),
        )
        self.retry(exc=exc)


# ── WebSocket progress helper ─────────────────────────────────────────────────

def _cv_progress(user_id: str, progress: int, step: str, message: str) -> bool:
    """
    Push a progress event to the user's CV processing WebSocket group.
    Returns True if the message was delivered, False if the channel layer
    was unavailable (so the caller can decide to fall back to a notification).
    """
    try:
        from channels.layers import get_channel_layer
        from asgiref.sync import async_to_sync

        channel_layer = get_channel_layer()
        if channel_layer is None:
            logger.warning("_cv_progress: channel layer is None — CHANNEL_LAYERS not configured.")
            return False

        async_to_sync(channel_layer.group_send)(
            f'cv_processing_{user_id}',
            {
                'type':    'cv_progress',
                'payload': {
                    'step':     step,
                    'progress': progress,
                    'message':  message,
                },
            },
        )
        return True
    except Exception as exc:
        logger.warning(f"_cv_progress: failed to push WS event: {exc}")
        return False


def _notify_cv_failure(user_id: str, reason: str) -> None:
    """
    Send a persistent in-app notification to the candidate when CV processing
    fails.  This is the fallback for when the WebSocket is unavailable or the
    user is no longer connected.

    Also notifies an admin so the failure is visible in the staff dashboard.
    """
    try:
        from apps.notifications.tasks import send_notification
        from apps.notifications.services import NotificationService

        send_notification.delay(
            user_id=user_id,
            notification_type='cv_processing_failed',
            title='CV Processing Failed',
            message=reason,
            priority='high',
        )

        # Alert internal staff so they can follow up if needed.
        NotificationService.send_to_role(
            role='recruiter',
            notification_type='system_notice',
            title='CV Processing Error',
            message=f'CV processing failed for candidate (user_id={user_id}). Reason: {reason}',
            data={'candidate_id': user_id},
            priority='normal',
        )
    except Exception as exc:
        logger.warning(f"_notify_cv_failure: notification delivery failed: {exc}")


# ── CV text extraction ────────────────────────────────────────────────────────

def _extract_text_from_cv(file_bytes: bytes, mime_type: str) -> str:
    """
    Write file_bytes to a temp file and use the appropriate langchain document
    loader to extract plain text.

    PDF  → PyPDFLoader   (pypdf backend, already in pyproject.toml)
    DOCX → Docx2txtLoader (docx2txt backend, already in pyproject.toml)

    Returns concatenated page text, or '' on failure (e.g. scanned image PDF).
    """
    import os
    import tempfile

    if 'pdf' in mime_type:
        ext = '.pdf'
    elif 'openxmlformats' in mime_type or 'msword' in mime_type or 'docx' in mime_type:
        ext = '.docx'
    else:
        ext = '.pdf'  # best-effort fallback

    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
            tmp.write(file_bytes)
            tmp_path = tmp.name

        if ext == '.pdf':
            from langchain_community.document_loaders import PyPDFLoader
            loader = PyPDFLoader(tmp_path)
        else:
            from langchain_community.document_loaders import Docx2txtLoader
            loader = Docx2txtLoader(tmp_path)

        docs = loader.load()
        return '\n'.join(doc.page_content for doc in docs).strip()

    except Exception as exc:
        logger.warning(f"_extract_text_from_cv ({mime_type}): {exc}")
        return ''
    finally:
        if tmp_path:
            try:
                os.unlink(tmp_path)
            except OSError:
                pass


def _build_current_profile_state(profile) -> str:
    """
    Serialise the candidate's existing profile into a compact text summary so
    the LLM knows what data is already present and can avoid re-extracting it.
    """
    lines = []

    for field in ('headline', 'bio', 'phone', 'location', 'website', 'github', 'linkedin'):
        val = getattr(profile, field, '')
        if val:
            lines.append(f"{field}: {val}")

    skills = list(profile.skills.select_related('skill').values_list('skill__name', flat=True))
    if skills:
        lines.append(f"existing_skills: {', '.join(skills)}")

    exps = list(profile.experiences.values('title', 'company', 'start_date', 'end_date', 'current'))
    if exps:
        exp_lines = [
            f"  - {e['title']} at {e['company']} "
            f"({'present' if e['current'] else (str(e['end_date'])[:4] if e['end_date'] else '?')})"
            for e in exps
        ]
        lines.append("existing_experiences:\n" + "\n".join(exp_lines))

    edus = list(profile.education.values('school', 'degree', 'start_year', 'end_year'))
    if edus:
        edu_lines = [
            f"  - {e['degree']} at {e['school']} ({e['start_year']}–{e['end_year'] or 'present'})"
            for e in edus
        ]
        lines.append("existing_education:\n" + "\n".join(edu_lines))

    certs = list(profile.certifications.values_list('name', flat=True))
    if certs:
        lines.append(f"existing_certifications: {', '.join(certs)}")

    langs = list(profile.languages.values_list('language', flat=True))
    if langs:
        lines.append(f"existing_languages: {', '.join(langs)}")

    return '\n'.join(lines) if lines else '(no existing profile data)'


# ── CV extraction schema (Pydantic) ──────────────────────────────────────────
#
# Canonical output contract for the LLM CV extraction call.
#
# Two uses:
#   1. llm.with_structured_output(CVExtractionResult)
#      The model's native JSON/function-call mode enforces the schema before
#      the response even reaches Python — no post-hoc JSON parsing needed.
#
#   2. CVExtractionResult.model_validate(parsed_dict)
#      Fallback validation when structured output is unavailable, ensuring
#      that malformed free-form JSON never propagates into _populate_profile_from_cv.
#
# Field names and types mirror the CandidateProfile family of Django models so
# that _populate_profile_from_cv() can consume model_dump() without translation.
#
# Imported here rather than inside the function so LangChain's reflection-based
# schema extraction (used by with_structured_output) works correctly at call time.

from typing import Optional, List as _List
from pydantic import BaseModel as _PydanticSchema, Field as _PydanticField


class _SkillExtract(_PydanticSchema):
    skill_name: str
    level: str = 'intermediate'       # beginner | intermediate | advanced | expert
    years_experience: int = 0


class _ExperienceExtract(_PydanticSchema):
    title: str
    company: str
    location: str = ''
    start_date: str = '2000-01-01'    # YYYY-MM-DD; year-only → YYYY-01-01
    end_date: Optional[str] = None
    current: bool = False
    description: str = ''


class _EducationExtract(_PydanticSchema):
    school: str
    degree: str
    field_of_study: str = ''
    start_year: int = 2000
    end_year: Optional[int] = None
    description: str = ''


class _CertificationExtract(_PydanticSchema):
    name: str
    issuer: str = ''
    year: Optional[int] = None


class _LanguageExtract(_PydanticSchema):
    language: str
    proficiency: str = 'intermediate'  # native | fluent | advanced | intermediate | basic


class _ProfileScalarsExtract(_PydanticSchema):
    headline: Optional[str] = None
    bio: Optional[str] = None
    phone: Optional[str] = None
    location: Optional[str] = None
    website: Optional[str] = None
    github: Optional[str] = None
    linkedin: Optional[str] = None


class CVExtractionResult(_PydanticSchema):
    """
    Complete output envelope for one CV extraction pass.

    model_dump() output is consumed directly by _populate_profile_from_cv():
      data['profile']        → scalar profile fields (fill-blank-only)
      data['skills']         → list of skill dicts
      data['experiences']    → list of work experience dicts
      data['education']      → list of education dicts
      data['certifications'] → list of certification dicts
      data['languages']      → list of language dicts
    """
    profile: _ProfileScalarsExtract = _PydanticField(default_factory=_ProfileScalarsExtract)
    skills: _List[_SkillExtract] = []
    experiences: _List[_ExperienceExtract] = []
    education: _List[_EducationExtract] = []
    certifications: _List[_CertificationExtract] = []
    languages: _List[_LanguageExtract] = []


# ── Shared markdown helper ────────────────────────────────────────────────────

def _strip_markdown_fences(text: str) -> str:
    """Remove ``` code fences that some models prepend/append despite instructions."""
    if text.startswith('```'):
        lines = text.split('\n')
        inner = lines[1:-1] if lines[-1].strip() == '```' else lines[1:]
        return '\n'.join(inner)
    return text


# ── LLM extraction ────────────────────────────────────────────────────────────

def _extract_cv_with_llm(file_bytes: bytes, profile) -> dict:
    """
    Extract structured profile data from a CV document and return it as a dict
    conforming to CVExtractionResult's field layout.

    Pipeline:
      1. Parse the file to plain text (PyPDFLoader / Docx2txtLoader).
      2. Snapshot the candidate's existing profile to prevent duplicate rows.
      3a. PRIMARY — llm.with_structured_output(CVExtractionResult):
            The model's native JSON/function-call mode enforces the Pydantic
            schema before the response reaches Python.  Zero post-hoc parsing.
      3b. FALLBACK — free-form JSON + CVExtractionResult.model_validate():
            Used when the model does not support structured output.
            Strips markdown fences, parses JSON, validates with Pydantic.
      3c. SELF-CORRECTION — one retry with error feedback:
            If the free-form output fails validation, the error is sent back to
            the model with a correction prompt for a single re-attempt.

    Returns {} if text extraction fails (scanned/image PDF) or all parsing
    attempts fail, so the caller can surface a clear error message.
    """
    import json
    import filetype as ft
    from langchain_core.messages import HumanMessage, AIMessage
    from django.conf import settings

    kind      = ft.guess(file_bytes)
    mime_type = kind.mime if kind else 'application/pdf'

    # Step 1 — plain text
    cv_text = _extract_text_from_cv(file_bytes, mime_type)
    if not cv_text:
        logger.error(
            "_extract_cv_with_llm: text extraction returned empty — "
            "possibly a scanned/image-only PDF."
        )
        return {}

    # Step 2 — existing profile snapshot
    current_state = _build_current_profile_state(profile)

    # Step 3 — LLM extraction
    prompt = (
        "You are an expert CV parser and profile enrichment specialist.\n\n"
        "EXISTING PROFILE (already populated — do NOT duplicate these):\n"
        f"{current_state}\n\n"
        "CV TEXT:\n"
        f"{cv_text}\n\n"
        "STRICT RULES:\n"
        "- Extract ONLY what is explicitly stated in the CV. Never invent or infer.\n"
        "- Rephrase descriptions professionally but add NO new facts.\n"
        "- For scalar profile fields already present above: use null unless the CV\n"
        "  provides clearly more complete information.\n"
        "- For list items (skills, experiences, education, certifications, languages):\n"
        "  omit any that already appear in the existing profile lists above.\n"
        "- Dates: YYYY-MM-DD. Year-only values → YYYY-01-01.\n"
        "- Set current=true only for roles still ongoing (no end date in the CV).\n"
        "- Skill level: beginner | intermediate | advanced | expert.\n"
        "- Language proficiency: native | fluent | advanced | intermediate | basic."
    )

    try:
        import os as _os
        # Propagate GOOGLE_API_KEY into the process environment so LangChain's
        # google_genai provider can find it, even inside Celery worker processes
        # that were started before Django settings were loaded.
        if settings.GOOGLE_API_KEY and not _os.environ.get('GOOGLE_API_KEY'):
            _os.environ['GOOGLE_API_KEY'] = settings.GOOGLE_API_KEY

        from langchain.chat_models import init_chat_model
        llm = init_chat_model(
            settings.LLM_MODEL,
            temperature=0,
            google_api_key=settings.GOOGLE_API_KEY or None,
        )

        # ── 3a: Primary — structured output (model-enforced schema) ──────────
        try:
            result = llm.with_structured_output(CVExtractionResult).invoke(
                [HumanMessage(content=prompt)]
            )
            return result.model_dump()
        except Exception as struct_exc:
            logger.warning(
                f"_extract_cv_with_llm: structured output unavailable "
                f"({type(struct_exc).__name__}: {struct_exc}); "
                "falling back to free-form JSON."
            )

        # ── 3b: Fallback — free-form JSON + Pydantic validation ──────────────
        raw = llm.invoke([HumanMessage(content=prompt)]).content.strip()
        raw = _strip_markdown_fences(raw)

        try:
            return CVExtractionResult.model_validate(json.loads(raw)).model_dump()
        except Exception as parse_err:
            logger.warning(
                f"_extract_cv_with_llm: free-form parse failed "
                f"({type(parse_err).__name__}: {parse_err}); "
                "sending self-correction prompt."
            )

        # ── 3c: Self-correction — one retry with error feedback ───────────────
        correction = (
            f"Your previous output failed validation with this error:\n{parse_err}\n\n"
            "Return ONLY a valid JSON object matching the required structure. "
            "No markdown fences, no extra keys, no explanation."
        )
        raw2 = llm.invoke([
            HumanMessage(content=prompt),
            AIMessage(content=raw),
            HumanMessage(content=correction),
        ]).content.strip()
        return CVExtractionResult.model_validate(
            json.loads(_strip_markdown_fences(raw2))
        ).model_dump()

    except Exception as exc:
        logger.error(f"_extract_cv_with_llm failed: {exc}", exc_info=True)
        return {}


# ── DB population ─────────────────────────────────────────────────────────────

def _populate_profile_from_cv(profile, data: dict):
    """
    Merge extracted CV data into the candidate's profile.

    Rules:
    - Profile scalar fields: fill only if currently blank (never overwrite).
    - Sub-resources: skip if a matching record already exists (case-insensitive
      comparison on key fields) to avoid duplicates.  Never delete existing rows.
    - Chronological order is preserved by the models' Meta.ordering; items are
      sorted by date before insertion so DB IDs reflect the CV order as well.
    """
    from django.db import transaction
    from apps.candidates.models import (
        CandidateSkill, Skill, WorkExperience,
        Education, Certification, CandidateLanguage,
    )

    with transaction.atomic():

        # ── Profile scalar fields ──────────────────────────────────────────────
        profile_data   = data.get('profile') or {}
        updated_fields = []
        for field in ('headline', 'bio', 'phone', 'location', 'website', 'github', 'linkedin'):
            new_val = profile_data.get(field)
            if new_val and not getattr(profile, field, ''):
                setattr(profile, field, new_val)
                updated_fields.append(field)
        if updated_fields:
            profile.save(update_fields=updated_fields + ['updated_at'])

        # ── Skills ────────────────────────────────────────────────────────────
        for s in (data.get('skills') or []):
            name = (s.get('skill_name') or '').strip()
            if not name:
                continue
            # Find or create the global Skill record (case-insensitive)
            existing_skill = Skill.objects.filter(name__iexact=name).first()
            if existing_skill:
                skill_obj = existing_skill
            else:
                skill_obj = Skill.objects.create(name=name.title())
            # Skip if candidate already has this skill
            if not CandidateSkill.objects.filter(candidate=profile, skill=skill_obj).exists():
                CandidateSkill.objects.create(
                    candidate=profile,
                    skill=skill_obj,
                    level=s.get('level', 'intermediate'),
                    years_experience=max(0, int(s.get('years_experience') or 0)),
                )

        # ── Work Experience — most recent first ───────────────────────────────
        experiences = sorted(
            data.get('experiences') or [],
            key=lambda e: e.get('start_date') or '1900-01-01',
            reverse=True,
        )
        # Pre-fetch existing records (title + company, lowercased) for O(1) lookup
        existing_exp = {
            (ex.title.lower(), ex.company.lower())
            for ex in profile.experiences.all()
        }
        for e in experiences:
            title   = (e.get('title')   or '').strip()
            company = (e.get('company') or '').strip()
            if not title or not company:
                continue
            # Skip if the same role+company already exists (case-insensitive)
            if (title.lower(), company.lower()) in existing_exp:
                continue
            WorkExperience.objects.create(
                candidate=profile,
                title=title,
                company=company,
                start_date=e.get('start_date') or '2000-01-01',
                location=e.get('location') or '',
                end_date=e.get('end_date'),
                current=bool(e.get('current', False)),
                description=e.get('description') or '',
            )
            existing_exp.add((title.lower(), company.lower()))

        # ── Education — most recent first ─────────────────────────────────────
        educations = sorted(
            data.get('education') or [],
            key=lambda ed: int(ed.get('start_year') or 0),
            reverse=True,
        )
        existing_edu = {
            (ed.school.lower(), ed.degree.lower())
            for ed in profile.education.all()
        }
        for ed in educations:
            school = (ed.get('school') or '').strip()
            degree = (ed.get('degree') or '').strip()
            if not school or not degree:
                continue
            if (school.lower(), degree.lower()) in existing_edu:
                continue
            Education.objects.create(
                candidate=profile,
                school=school,
                degree=degree,
                start_year=int(ed.get('start_year') or 2000),
                field_of_study=ed.get('field_of_study') or '',
                end_year=ed.get('end_year'),
                description=ed.get('description') or '',
            )
            existing_edu.add((school.lower(), degree.lower()))

        # ── Certifications ────────────────────────────────────────────────────
        existing_cert = {c.name.lower() for c in profile.certifications.all()}
        for c in (data.get('certifications') or []):
            name = (c.get('name') or '').strip()
            if not name or name.lower() in existing_cert:
                continue
            Certification.objects.create(
                candidate=profile,
                name=name,
                issuer=c.get('issuer') or '',
                year=c.get('year'),
            )
            existing_cert.add(name.lower())

        # ── Languages ─────────────────────────────────────────────────────────
        existing_lang = {l.language.lower() for l in profile.languages.all()}
        for lang in (data.get('languages') or []):
            language = (lang.get('language') or '').strip()
            if not language or language.lower() in existing_lang:
                continue
            CandidateLanguage.objects.create(
                candidate=profile,
                language=language,
                proficiency=lang.get('proficiency', 'intermediate'),
            )
            existing_lang.add(language.lower())

    logger.info(
        f"_populate_profile_from_cv: profile={profile.id} "
        f"skills={len(data.get('skills') or [])} "
        f"exp={len(data.get('experiences') or [])} "
        f"edu={len(data.get('education') or [])}"
    )


# ─────────────────────────────────────────────────────────────────────────────
# Harmonized CV generation
# ─────────────────────────────────────────────────────────────────────────────

@shared_task(bind=True, max_retries=2, default_retry_delay=60)
def generate_harmonized_cv(self, user_id: str):
    """
    Build an ATS-optimized, LLM-harmonized CV from the candidate's profile
    data, upload it to Supabase Storage, and store the URL in
    CandidateProfile.harmonized_cv_url.

    The generated CV is an HTML document with clean, ATS-friendly formatting.
    It is stored at:
        candidates/{user_id}/harmonized_cv.html
    in the SUPABASE_DOCUMENTS_BUCKET bucket.

    Triggered by:
        • Resume upload   (DocumentUploadView)
        • Profile PATCH   (CandidateProfileViewSet.me)
    """
    User = get_user_model()
    try:
        candidate = User.objects.get(id=user_id)
    except User.DoesNotExist:
        logger.error(f"generate_harmonized_cv: user {user_id} not found.")
        return

    try:
        profile = candidate.candidate_profile
    except Exception:
        logger.error(f"generate_harmonized_cv: no candidate_profile for user {user_id}.")
        return

    try:
        html_content = _build_harmonized_cv_html(profile)
    except Exception as exc:
        logger.error(f"generate_harmonized_cv: LLM build failed for {user_id}: {exc}", exc_info=True)
        self.retry(exc=exc)
        return

    try:
        url = _upload_harmonized_cv(user_id, html_content)
    except Exception as exc:
        logger.error(f"generate_harmonized_cv: upload failed for {user_id}: {exc}", exc_info=True)
        self.retry(exc=exc)
        return

    from apps.candidates.models import CandidateProfile as CP
    CP.objects.filter(user_id=user_id).update(harmonized_cv_url=url)
    logger.info(f"generate_harmonized_cv: done for user {user_id}, url={url}")


def _build_harmonized_cv_html(profile) -> str:
    """
    Use the LLM to rewrite the candidate's profile as a clean, ATS-optimized
    HTML resume.  Falls back to a template-rendered HTML if the LLM call fails.
    """
    from django.conf import settings

    # ── Gather profile data ───────────────────────────────────────────────────
    name  = profile.user.get_full_name() or profile.user.email
    email = profile.user.email
    phone = profile.phone or ''
    loc   = profile.location or ''
    linkedin = profile.linkedin or ''
    github   = profile.github or ''
    website  = profile.website or ''

    skills = list(profile.skills.select_related('skill').all()[:20])
    exps   = list(profile.experiences.order_by('-start_date')[:10])
    edus   = list(profile.education.order_by('-start_year')[:5])
    certs  = list(profile.certifications.all()[:8])
    langs  = list(profile.languages.all()[:6])

    # ── Build LLM prompt ──────────────────────────────────────────────────────
    skill_str = ', '.join(s.skill.name for s in skills) if skills else 'N/A'
    exp_str   = '\n'.join(
        f"  - {e.title} at {e.company} "
        f"({e.start_date.year if e.start_date else '?'}–"
        f"{e.end_date.year if e.end_date else 'present'})"
        + (f": {e.description[:200]}" if e.description else "")
        for e in exps
    ) if exps else '  N/A'
    edu_str = '\n'.join(
        f"  - {e.degree}, {e.school} ({e.start_year}–{e.end_year or 'present'})"
        for e in edus
    ) if edus else '  N/A'
    cert_str = ', '.join(f"{c.name} ({c.issuer})" for c in certs) if certs else 'N/A'
    lang_str = ', '.join(f"{l.language} ({l.proficiency})" for l in langs) if langs else 'N/A'
    bio      = profile.bio or ''

    prompt = f"""You are an expert resume writer. Convert the following candidate profile
into a clean, ATS-optimized HTML resume.

STRICT RULES:
- Use semantic HTML5. No JavaScript. No external CSS. Inline styles only.
- Professional tone. Rephrase but do not fabricate new facts.
- Sections: Contact, Professional Summary, Work Experience, Education, Skills, Certifications, Languages.
- Output ONLY the complete HTML document starting with <!DOCTYPE html>.

CANDIDATE DATA:
Name: {name}
Email: {email}
Phone: {phone}
Location: {loc}
LinkedIn: {linkedin}
GitHub: {github}
Website: {website}

Professional Summary:
{bio}

Work Experience:
{exp_str}

Education:
{edu_str}

Skills: {skill_str}
Certifications: {cert_str}
Languages: {lang_str}
"""

    try:
        import os as _os
        if settings.GOOGLE_API_KEY and not _os.environ.get('GOOGLE_API_KEY'):
            _os.environ['GOOGLE_API_KEY'] = settings.GOOGLE_API_KEY

        from langchain.chat_models import init_chat_model
        from langchain_core.messages import HumanMessage

        llm      = init_chat_model(
            settings.LLM_MODEL,
            temperature=0.3,
            google_api_key=settings.GOOGLE_API_KEY or None,
        )
        result   = llm.invoke([HumanMessage(content=prompt)])
        raw_html = result.content.strip() if hasattr(result, 'content') else str(result).strip()

        raw_html = _strip_markdown_fences(raw_html)

        if raw_html.lower().startswith('<!doctype') or raw_html.lower().startswith('<html'):
            return raw_html

    except Exception as exc:
        logger.warning(f"_build_harmonized_cv_html: LLM failed, using template: {exc}")

    # ── Fallback: template-rendered HTML (no LLM) ─────────────────────────────
    exp_rows = ''.join(
        f"<li><strong>{e.title}</strong> — {e.company} "
        f"({e.start_date.year if e.start_date else '?'}–"
        f"{e.end_date.year if e.end_date else 'present'})"
        + (f"<br><small>{e.description[:300]}</small>" if e.description else "")
        + "</li>"
        for e in exps
    )
    edu_rows = ''.join(
        f"<li><strong>{e.degree}</strong>, {e.school} ({e.start_year}–{e.end_year or ''})</li>"
        for e in edus
    )
    return f"""<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><title>{name} — CV</title>
<style>
  body{{font-family:Arial,sans-serif;max-width:800px;margin:40px auto;color:#222;line-height:1.5}}
  h1{{font-size:1.8em;margin-bottom:4px}}
  h2{{font-size:1.1em;border-bottom:1px solid #ccc;padding-bottom:4px;margin-top:24px}}
  .contact{{color:#555;font-size:.9em;margin-bottom:16px}}
  ul{{margin:0;padding-left:20px}}
  li{{margin-bottom:6px}}
</style>
</head>
<body>
  <h1>{name}</h1>
  <div class="contact">{email}{' | '+phone if phone else ''}{' | '+loc if loc else ''}</div>
  {'<h2>Professional Summary</h2><p>'+bio+'</p>' if bio else ''}
  <h2>Work Experience</h2><ul>{exp_rows or '<li>N/A</li>'}</ul>
  <h2>Education</h2><ul>{edu_rows or '<li>N/A</li>'}</ul>
  <h2>Skills</h2><p>{skill_str}</p>
  {'<h2>Certifications</h2><p>'+cert_str+'</p>' if certs else ''}
  {'<h2>Languages</h2><p>'+lang_str+'</p>' if langs else ''}
</body>
</html>"""


def _upload_harmonized_cv(user_id: str, html_content: str) -> str:
    """Upload the harmonized CV HTML to Supabase Storage and return the public URL."""
    from apps.candidates.services import CandidateDocumentService

    client      = CandidateDocumentService._get_client()
    bucket_name = CandidateDocumentService._bucket()
    path        = f"candidates/{user_id}/harmonized_cv.html"
    content_bytes = html_content.encode('utf-8')

    client.storage.from_(bucket_name).upload(
        path=path,
        file=content_bytes,
        file_options={'content-type': 'text/html; charset=utf-8', 'upsert': 'true'},
    )

    result = client.storage.from_(bucket_name).get_public_url(path)
    return result if isinstance(result, str) else (result.get('publicURL') or result.get('publicUrl', ''))
