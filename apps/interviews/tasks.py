"""
apps/interviews/tasks.py — Async interview tasks
"""
import logging
from celery import shared_task

logger = logging.getLogger('apps.interviews')


@shared_task(bind=True, max_retries=3)
def generate_interview_questions(self, process_id: str):
    """
    Use AI to generate a question bank for an interview process.
    Questions are split into written + verbal types.
    """
    try:
        from django.conf import settings
        import anthropic
        import json
        from .models import InterviewProcess, QuestionBank

        process     = InterviewProcess.objects.select_related(
            'application__job', 'application__candidate'
        ).get(id=process_id)

        job         = process.application.job
        candidate   = process.application.candidate

        prompt = f"""You are a senior recruiter generating interview questions.

JOB: {job.title} at {job.company_name}
REQUIREMENTS: {', '.join(job.requirements[:5]) if job.requirements else 'Not specified'}
EXPERIENCE LEVEL: {job.experience_level}

Generate exactly 10 interview questions:
- 4 written assessment questions (type: "written")
- 6 live interview questions (type: "verbal")

Respond ONLY with a valid JSON array:
[
  {{"question": "...", "type": "written"}},
  {{"question": "...", "type": "verbal"}},
  ...
]"""

        client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
        message = client.messages.create(
            model='claude-opus-4-5',
            max_tokens=1024,
            messages=[{'role': 'user', 'content': prompt}],
        )

        questions = json.loads(message.content[0].text)

        bulk = [
            QuestionBank(
                process=process,
                question=q['question'],
                question_type=q['type'],
                ai_generated=True,
                order=i,
            )
            for i, q in enumerate(questions)
        ]
        QuestionBank.objects.bulk_create(bulk)
        logger.info(f"Generated {len(bulk)} questions for process {process_id}")

    except Exception as exc:
        logger.error(f"generate_interview_questions failed for {process_id}: {exc}", exc_info=True)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=3)
def grade_written_assessment(self, assessment_id: str):
    """
    AI grades each written assessment answer.
    """
    try:
        from django.conf import settings
        import anthropic
        import json
        from .models import WrittenAssessment

        assessment = WrittenAssessment.objects.prefetch_related(
            'answers__question',
        ).select_related('process__application__job').get(id=assessment_id)

        job    = assessment.process.application.job
        client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
        total  = 0

        for answer in assessment.answers.all():
            prompt = f"""Grade this written assessment answer out of 10.

Job: {job.title}
Question: {answer.question.question}
Answer: {answer.answer}

Respond ONLY with JSON:
{{"score": 7.5, "comment": "Brief constructive feedback"}}"""

            try:
                msg    = client.messages.create(
                    model='claude-opus-4-5', max_tokens=256,
                    messages=[{'role': 'user', 'content': prompt}],
                )
                result = json.loads(msg.content[0].text)
                answer.ai_score   = result.get('score', 0)
                answer.ai_comment = result.get('comment', '')
                answer.save(update_fields=['ai_score', 'ai_comment'])
                total += answer.ai_score
            except Exception as exc:
                logger.warning(f"Answer grading failed: {exc}")

        answers_count = assessment.answers.count()
        if answers_count:
            assessment.ai_score = round(total / answers_count, 2)

        assessment.status = 'graded'
        assessment.save(update_fields=['ai_score', 'status'])
        logger.info(f"Written assessment {assessment_id} graded. Score: {assessment.ai_score}")

    except Exception as exc:
        logger.error(f"grade_written_assessment failed for {assessment_id}: {exc}", exc_info=True)
        raise self.retry(exc=exc)


@shared_task(bind=True, max_retries=2)
def review_candidate_video(self, video_id: str):
    """
    AI reviews a candidate's self-introduction video (via transcript).
    """
    try:
        from django.conf import settings
        import anthropic
        import json
        from apps.candidates.models import CandidateVideo

        video = CandidateVideo.objects.select_related('candidate__user').get(id=video_id)

        if not video.transcript:
            logger.warning(f"No transcript for video {video_id}; skipping review.")
            return

        client = anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)

        prompt = f"""Review this candidate's self-introduction video transcript.

Transcript: {video.transcript[:2000]}

Score out of 10 and provide feedback. Respond ONLY with JSON:
{{
  "score": 7.0,
  "communication": "Clear and confident",
  "professionalism": "Professional",
  "key_strengths": ["strength1"],
  "areas_to_improve": ["area1"]
}}"""

        msg    = client.messages.create(
            model='claude-opus-4-5', max_tokens=512,
            messages=[{'role': 'user', 'content': prompt}],
        )
        result = json.loads(msg.content[0].text)
        video.ai_score   = result.get('score', 0)
        video.ai_feedback = result
        video.reviewed   = True
        video.save(update_fields=['ai_score', 'ai_feedback', 'reviewed'])
        logger.info(f"Video {video_id} AI-reviewed. Score: {video.ai_score}")

    except Exception as exc:
        logger.error(f"review_candidate_video failed for {video_id}: {exc}", exc_info=True)
        raise self.retry(exc=exc)