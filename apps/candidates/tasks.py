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

        _cv_progress(user_id, 25, 'analyzing', 'AI is reading your CV...')

        extracted = _extract_cv_with_gemini(file_bytes)

        if not extracted:
            _cv_progress(user_id, 0, 'error',
                         'Could not extract data from your CV. '
                         'Please ensure it is a readable PDF or DOCX file.')
            return

        _cv_progress(user_id, 65, 'populating', 'Updating your profile...')

        try:
            profile = candidate.candidate_profile
        except Exception:
            _cv_progress(user_id, 0, 'error',
                         'Profile not found. Please create a profile first.')
            return

        _populate_profile_from_cv(profile, extracted)

        _cv_progress(user_id, 88, 'finalizing', 'Generating match scores...')

        try:
            from apps.matching.tasks import generate_candidate_embedding
            generate_candidate_embedding.delay(str(profile.id))
        except Exception:
            pass

        _cv_progress(user_id, 100, 'complete',
                     'Profile updated from your CV! Review and refine the imported information.')

        logger.info(f"process_cv_with_llm: completed for user {user_id}")

    except Exception as exc:
        logger.error(
            f"process_cv_with_llm failed for user {user_id}: {exc}", exc_info=True
        )
        _cv_progress(user_id, 0, 'error',
                     'Processing failed. Please try uploading your CV again.')
        self.retry(exc=exc)


# ── WebSocket progress helper ─────────────────────────────────────────────────

def _cv_progress(user_id: str, progress: int, step: str, message: str):
    """Push a progress event to the user's CV processing WebSocket group."""
    try:
        from channels.layers import get_channel_layer
        from asgiref.sync import async_to_sync

        channel_layer = get_channel_layer()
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
    except Exception as exc:
        logger.warning(f"_cv_progress: failed to push WS event: {exc}")


# ── LLM extraction ────────────────────────────────────────────────────────────

def _extract_cv_with_gemini(file_bytes: bytes) -> dict:
    """
    Send the CV bytes to Google Gemini for structured data extraction.
    Uses langchain-google-genai (installed) for multimodal document understanding.
    """
    import base64
    import json
    import filetype as ft

    try:
        from langchain_google_genai import ChatGoogleGenerativeAI
        from langchain_core.messages import HumanMessage
        from django.conf import settings

        kind      = ft.guess(file_bytes)
        mime_type = kind.mime if kind else 'application/pdf'

        model = ChatGoogleGenerativeAI(
            model='gemini-2.0-flash',
            google_api_key=settings.GOOGLE_API_KEY,
            temperature=0.05,
        )

        b64_data = base64.b64encode(file_bytes).decode('utf-8')

        schema_example = (
            '{"profile":{"headline":null,"bio":null,"phone":null,"location":null,'
            '"website":null,"github":null,"linkedin":null},'
            '"skills":[{"skill_name":"Python","level":"advanced","years_experience":3}],'
            '"experiences":[{"title":"Engineer","company":"ACME","location":"Lagos","'
            'start_date":"2021-01-01","end_date":null,"current":true,"description":"..."}],'
            '"education":[{"school":"MIT","degree":"B.Sc Computer Science",'
            '"field_of_study":"CS","start_year":2017,"end_year":2021,"description":""}],'
            '"certifications":[{"name":"AWS SAA","issuer":"Amazon","year":2022}],'
            '"languages":[{"language":"English","proficiency":"native"}]}'
        )

        prompt = (
            "You are an expert CV parser. Analyse the provided CV/resume document.\n\n"
            "STRICT RULES:\n"
            "- Extract ONLY what is explicitly stated. Never invent or infer missing data.\n"
            "- Rephrase descriptions professionally, but add NO new facts.\n"
            "- Dates: use YYYY-MM-DD. If only a year is given, use YYYY-01-01.\n"
            "- Include only clearly named technical/professional skills.\n"
            "- Null for any field that is not present in the CV.\n\n"
            "Return ONLY a valid JSON object, NO markdown, matching this schema:\n"
            + schema_example
        )

        message = HumanMessage(content=[
            {'type': 'media', 'mime_type': mime_type, 'data': b64_data},
            {'type': 'text',  'text': prompt},
        ])

        response = model.invoke([message])
        raw_text = response.content.strip()

        # Strip any markdown fences the model may add despite instructions
        if raw_text.startswith('```'):
            lines    = raw_text.split('\n')
            raw_text = '\n'.join(lines[1:-1] if lines[-1].strip() == '```' else lines[1:])

        return json.loads(raw_text)

    except Exception as exc:
        logger.error(f"_extract_cv_with_gemini failed: {exc}", exc_info=True)
        return {}


# ── DB population ─────────────────────────────────────────────────────────────

def _populate_profile_from_cv(profile, data: dict):
    """
    Write extracted CV data to the database.

    Conservative rules:
    - Profile fields: only set if the field is currently blank.
    - Sub-resources: get_or_create to avoid duplicates; never delete existing rows.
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
            skill_obj, _ = Skill.objects.get_or_create(
                name__iexact=name,
                defaults={'name': name.title()},
            )
            CandidateSkill.objects.get_or_create(
                candidate=profile,
                skill=skill_obj,
                defaults={
                    'level':            s.get('level', 'intermediate'),
                    'years_experience': max(0, int(s.get('years_experience') or 0)),
                },
            )

        # ── Work Experience ───────────────────────────────────────────────────
        for e in (data.get('experiences') or []):
            title   = (e.get('title')   or '').strip()
            company = (e.get('company') or '').strip()
            if not title or not company:
                continue
            WorkExperience.objects.get_or_create(
                candidate=profile,
                title=title,
                company=company,
                start_date=e.get('start_date') or '2000-01-01',
                defaults={
                    'location':    e.get('location')    or '',
                    'end_date':    e.get('end_date'),
                    'current':     bool(e.get('current', False)),
                    'description': e.get('description') or '',
                },
            )

        # ── Education ─────────────────────────────────────────────────────────
        for ed in (data.get('education') or []):
            school = (ed.get('school') or '').strip()
            degree = (ed.get('degree') or '').strip()
            if not school or not degree:
                continue
            Education.objects.get_or_create(
                candidate=profile,
                school=school,
                degree=degree,
                start_year=int(ed.get('start_year') or 2000),
                defaults={
                    'field_of_study': ed.get('field_of_study') or '',
                    'end_year':       ed.get('end_year'),
                    'description':    ed.get('description')    or '',
                },
            )

        # ── Certifications ────────────────────────────────────────────────────
        for c in (data.get('certifications') or []):
            name = (c.get('name') or '').strip()
            if not name:
                continue
            Certification.objects.get_or_create(
                candidate=profile,
                name=name,
                defaults={
                    'issuer': c.get('issuer') or '',
                    'year':   c.get('year'),
                },
            )

        # ── Languages ─────────────────────────────────────────────────────────
        for lang in (data.get('languages') or []):
            language = (lang.get('language') or '').strip()
            if not language:
                continue
            CandidateLanguage.objects.get_or_create(
                candidate=profile,
                language=language,
                defaults={'proficiency': lang.get('proficiency', 'intermediate')},
            )

    logger.info(
        f"_populate_profile_from_cv: profile={profile.id} "
        f"skills={len(data.get('skills') or [])} "
        f"exp={len(data.get('experiences') or [])} "
        f"edu={len(data.get('education') or [])}"
    )
