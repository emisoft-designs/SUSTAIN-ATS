"""
apps/interviews/tasks.py — Async interview AI tasks

All LLM calls use LangChain's init_chat_model so the model provider is
configurable via the LLM_MODEL env var (e.g. "google_genai:gemini-2.5-flash").
LangChain reads the relevant API key automatically from the environment
(GOOGLE_API_KEY / ANTHROPIC_API_KEY / OPENAI_API_KEY).
load_dotenv() is called by settings.py at Django startup, which covers
both the web process and Celery workers.
"""
import json
import logging
from celery import shared_task

logger = logging.getLogger('apps.interviews')


def _get_llm():
    """Return a configured chat model via LangChain's init_chat_model."""
    from langchain.chat_models import init_chat_model
    from django.conf import settings
    model_id = getattr(settings, "LLM_MODEL", "google_genai:gemini-2.5-flash")
    return init_chat_model(model_id, temperature=0)


@shared_task(bind=True, max_retries=3)
def generate_interview_questions(self, process_id: str):
    """
    Use AI to generate a question bank for an interview process.
    Questions are split into written (4) and verbal (6) types.
    """
    try:
        from langchain_core.messages import HumanMessage
        from langchain_core.output_parsers import JsonOutputParser
        from .models import InterviewProcess, QuestionBank

        process = InterviewProcess.objects.select_related(
            'application__job', 'application__candidate'
        ).get(id=process_id)

        job = process.application.job

        prompt = f"""You are a senior recruiter generating interview questions.

JOB: {job.title} at {job.company_name}
DEPARTMENT: {job.department or 'Not specified'}
EXPERIENCE LEVEL: {job.experience_level}
REQUIRED SKILLS: {', '.join(job.required_skills[:8]) if job.required_skills else 'Not specified'}
REQUIREMENTS: {', '.join(job.requirements[:5]) if job.requirements else 'Not specified'}

Generate exactly 10 interview questions:
- 4 written assessment questions (type: "written") — deep, thoughtful, answerable in text
- 6 live interview questions (type: "verbal") — conversational, technical or behavioural

Respond ONLY with a valid JSON array, no markdown, no commentary:
[
  {{"question": "...", "type": "written"}},
  {{"question": "...", "type": "verbal"}}
]"""

        llm   = _get_llm()
        chain = llm | JsonOutputParser()
        questions = chain.invoke([HumanMessage(content=prompt)])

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
    AI grades each written assessment answer and computes an overall score.
    """
    try:
        from langchain_core.messages import HumanMessage
        from langchain_core.output_parsers import JsonOutputParser
        from .models import WrittenAssessment

        assessment = WrittenAssessment.objects.prefetch_related(
            'answers__question',
        ).select_related('process__application__job').get(id=assessment_id)

        job   = assessment.process.application.job
        llm   = _get_llm()
        chain = llm | JsonOutputParser()
        total = 0

        for answer in assessment.answers.all():
            prompt = f"""Grade this written assessment answer for a {job.title} role.

Question: {answer.question.question}
Candidate Answer: {answer.answer}

Score out of 10 and provide brief constructive feedback.
Respond ONLY with valid JSON, no markdown:
{{"score": 7.5, "comment": "Brief constructive feedback here"}}"""

            try:
                result = chain.invoke([HumanMessage(content=prompt)])
                answer.ai_score   = float(result.get('score', 0))
                answer.ai_comment = result.get('comment', '')
                answer.save(update_fields=['ai_score', 'ai_comment'])
                total += answer.ai_score
            except Exception as exc:
                logger.warning(f"Answer grading failed for answer {answer.id}: {exc}")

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
    AI reviews a candidate's self-introduction video via its transcript.
    """
    try:
        from langchain_core.messages import HumanMessage
        from langchain_core.output_parsers import JsonOutputParser
        from apps.applications.models import ApplicationVideo

        video = ApplicationVideo.objects.select_related('application__candidate').get(id=video_id)

        if not video.transcript:
            logger.warning(f"No transcript for video {video_id}; skipping review.")
            return

        prompt = f"""Review this candidate's self-introduction video transcript and score it.

Transcript:
{video.transcript[:3000]}

Evaluate communication clarity, professionalism, and overall impression.
Respond ONLY with valid JSON, no markdown:
{{
  "score": 7.0,
  "communication": "Clear and confident delivery",
  "professionalism": "Professional tone and presentation",
  "key_strengths": ["strength 1", "strength 2"],
  "areas_to_improve": ["area 1"]
}}"""

        llm    = _get_llm()
        chain  = llm | JsonOutputParser()
        result = chain.invoke([HumanMessage(content=prompt)])

        video.ai_score    = float(result.get('score', 0))
        video.ai_feedback = result
        video.reviewed    = True
        video.save(update_fields=['ai_score', 'ai_feedback', 'reviewed'])
        logger.info(f"Video {video_id} reviewed. Score: {video.ai_score}")

    except Exception as exc:
        logger.error(f"review_candidate_video failed for {video_id}: {exc}", exc_info=True)
        raise self.retry(exc=exc)
