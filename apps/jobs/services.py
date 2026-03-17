"""
apps/jobs/services.py — Job posting business logic

JobService is the single entry point for all job-related operations.
Views delegate here; tasks reference this service for consistency.
"""
import logging
from django.utils import timezone
from .models import JobPost

logger = logging.getLogger('apps.jobs')


class JobService:

    # ── Create ────────────────────────────────────────────────────────────────

    @staticmethod
    def create_job(recruiter, validated_data: dict) -> JobPost:
        """Persist a new job post and queue embedding generation."""
        job = JobPost.objects.create(recruiter=recruiter, **validated_data)

        from apps.matching.tasks import generate_job_embedding
        generate_job_embedding.delay(str(job.id))

        logger.info(f"JobPost {job.id} created by recruiter {recruiter.id}")

        try:
            from apps.analytics.services import AuditService
            AuditService.log(
                actor=recruiter,
                action='job.created',
                category='job',
                resource_type='JobPost',
                resource_id=job.id,
                details={'title': job.title, 'company': job.company_name},
            )
        except Exception:
            pass

        return job

    # ── Update ────────────────────────────────────────────────────────────────

    @staticmethod
    def update_job(job: JobPost, validated_data: dict) -> JobPost:
        """Update a job post and re-queue embedding + match recomputation."""
        for attr, value in validated_data.items():
            setattr(job, attr, value)
        job.save()

        from apps.matching.tasks import generate_job_embedding, compute_matches_for_job
        generate_job_embedding.delay(str(job.id))
        compute_matches_for_job.delay(str(job.id))

        logger.info(f"JobPost {job.id} updated — re-embedding triggered.")
        return job

    # ── Publish / Unpublish ───────────────────────────────────────────────────

    @staticmethod
    def publish(job: JobPost, actor) -> JobPost:
        """Make a job visible to candidates."""
        job.is_published = True
        job.save(update_fields=['is_published'])
        logger.info(f"JobPost {job.id} published by {actor.id}")

        # Trigger match computation so candidates see this job in recommendations
        try:
            from apps.matching.tasks import compute_matches_for_job
            compute_matches_for_job.delay(str(job.id))
        except Exception as exc:
            logger.warning(f"Match computation trigger failed for job {job.id}: {exc}")

        try:
            from apps.notifications.services import NotificationService

            # Notify candidates about the new opening
            NotificationService.send_to_role(
                role='candidate',
                notification_type='new_job_posted',
                title='New Job Opportunity',
                message=f'A new position "{job.title}" at {job.company_name} has been posted.',
                data={'job_id': str(job.id), 'title': job.title},
                priority='normal',
            )

            # Notify interviewers so they can prepare for incoming candidates
            NotificationService.send_to_role(
                role='interviewer',
                notification_type='new_job_posted',
                title='New Role Published',
                message=f'A new role "{job.title}" is now live and may require interview capacity.',
                data={'job_id': str(job.id), 'title': job.title},
                priority='low',
            )

            # Notify admins for oversight
            NotificationService.send_to_role(
                role='admin',
                notification_type='new_job_posted',
                title='Job Posted',
                message=f'"{job.title}" at {job.company_name} was published by recruiter {actor.get_full_name()}.',
                data={'job_id': str(job.id), 'title': job.title, 'recruiter_id': str(actor.id)},
                priority='low',
            )

            # Notify board members (pipeline visibility)
            NotificationService.send_to_role(
                role='board',
                notification_type='new_job_posted',
                title='Pipeline Update',
                message=f'New opening: "{job.title}" at {job.company_name}.',
                data={'job_id': str(job.id), 'title': job.title},
                priority='low',
            )
        except Exception as exc:
            logger.warning(f"New job notification failed for {job.id}: {exc}")

        return job

    @staticmethod
    def unpublish(job: JobPost, actor) -> JobPost:
        """Hide a job from candidates."""
        job.is_published = False
        job.save(update_fields=['is_published'])
        logger.info(f"JobPost {job.id} unpublished by {actor.id}")
        return job

    # ── Pipeline summary ──────────────────────────────────────────────────────

    @staticmethod
    def get_pipeline_summary(job: JobPost) -> dict:
        """Return application counts per stage for this job."""
        from apps.applications.models import Application
        applications = Application.objects.filter(job=job)
        stage_counts = {
            stage: applications.filter(stage=stage).count()
            for stage, _ in Application.Stage.choices
        }
        return {
            'job_id': str(job.id),
            'title': job.title,
            'total_applications': applications.count(),
            'by_stage': stage_counts,
        }

    # ── AI Summary ────────────────────────────────────────────────────────────

    @staticmethod
    def generate_ai_summary(job: JobPost) -> str:
        """
        Generate a concise AI summary for the job post using the configured LLM.
        Saves the result to job.ai_summary and returns the generated text.
        """
        from django.conf import settings
        from langchain.chat_models import init_chat_models
        from langchain_core.messages import SystemMessage, HumanMessage

        model_id = getattr(settings, 'LLM_MODEL', 'google_genai:gemini-2.5-flash')
        llm = init_chat_models(model_id, temperature=0.3)

        requirements_text = '\n'.join(f'- {r}' for r in (job.requirements or []))
        responsibilities_text = '\n'.join(f'- {r}' for r in (job.responsibilities or []))
        skills_text = ', '.join(job.required_skills or [])

        system_prompt = (
            "You are an expert recruiter assistant. Write a concise, engaging 2-3 sentence "
            "summary of a job posting that highlights the key role, team context, and what "
            "makes this position unique. Be direct and informative. Return only the summary "
            "text with no preamble or labels."
        )

        user_message = (
            f"Job Title: {job.title}\n"
            f"Company: {job.company_name}\n"
            f"Department: {job.department}\n"
            f"Location: {job.location} ({'Remote' if job.remote else 'On-site'})\n"
            f"Description: {job.description[:800]}\n"
            + (f"Responsibilities:\n{responsibilities_text}\n" if responsibilities_text else "")
            + (f"Requirements:\n{requirements_text}\n" if requirements_text else "")
            + (f"Key Skills: {skills_text}" if skills_text else "")
        )

        result = llm.invoke([
            SystemMessage(content=system_prompt),
            HumanMessage(content=user_message),
        ])

        summary = result.content.strip()
        job.ai_summary = summary
        job.save(update_fields=['ai_summary'])
        logger.info(f"AI summary generated for job {job.id}")
        return summary

    # ── Top AI-matched candidates ─────────────────────────────────────────────

    @staticmethod
    def get_recommended_candidates(job: JobPost, limit: int = 20):
        """Return top AI-matched candidates for this job (post reranking)."""
        from apps.matching.models import JobMatchScore
        return (
            JobMatchScore.objects
            .filter(job=job, computed=True)
            .order_by('-ranking_score')
            .select_related('candidate', 'candidate__candidate_profile')[:limit]
        )
