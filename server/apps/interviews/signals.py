"""
apps/interviews/signals.py

Responsibility
──────────────
For every new interviewer account that carries _pending_org_data, resolve or
create the InterviewerCompany and link it to the InterviewerProfile.

This mirrors the recruiters app signal pattern exactly:

  recruiters/signals.py  → creates Company + RecruiterProfile
  interviews/signals.py  → creates InterviewerCompany + links InterviewerProfile

Why a separate signal instead of reusing the users app signal
──────────────────────────────────────────────────────────────
The users app signal (_create_profile_for_role) creates a bare
InterviewerProfile via get_or_create with no company data — that is correct
because company affiliation is optional for interviewers (internal/individual
interviewers have no company).

This signal's job is additive: if _pending_org_data is present (i.e. the
registrant declared they are a consulting firm), it resolves the company and
patches the profile.  If absent, it does nothing — the bare profile is correct.

_pending_org_data contract
──────────────────────────
Ephemeral Python instance attribute set before user.save() in
AuthService.register():

    user._pending_org_data = {
        'org_name':          'Interviewing Co.',
        'org_location':      'Lagos, Nigeria',
        'is_consulting_firm': True,         # always True when org data is present
    }

Lifecycle: born before save(), read during post_save, dies with the instance.
Never persisted to the database.

Signal ordering
───────────────
The users app signal fires first and creates the bare InterviewerProfile.
This signal fires second (different dispatch_uid) and patches it.
Because both use get_or_create / filter-then-update, the order does not
affect correctness — the second signal will always find the profile row.
"""
import logging

from django.db.models.signals import post_save
from django.dispatch import receiver
from django.contrib.auth import get_user_model

from .models import InterviewerProfile, InterviewerCompany

logger = logging.getLogger('apps.interviews')
User   = get_user_model()


def _resolve_interviewer_company(user) -> InterviewerCompany | None:
    """
    Return the InterviewerCompany to link to this interviewer's profile,
    or None if no org data is available.

    Resolution order
    ─────────────────
    1. _pending_org_data present  — registration path.
       get_or_create on (name, location) so two interviewers from the same
       consulting firm share one company row.

    2. _pending_org_data absent   — internal/individual path.
       Returns None — no company affiliation needed.

    Unlike the recruiter signal there is no fallback placeholder company
    because company affiliation is genuinely optional for interviewers.
    A missing company on an interviewer profile is valid and expected.
    """
    org_data = getattr(user, '_pending_org_data', None)

    if not org_data:
        return None

    if not org_data.get('is_consulting_firm'):
        return None

    org_name     = org_data.get('org_name', '').strip()
    org_location = org_data.get('org_location', '').strip()

    if not org_name or not org_location:
        logger.warning(
            f"[Signal] _pending_org_data present for interviewer user {user.id} "
            f"but org_name or org_location is empty — skipping company creation."
        )
        return None

    company, created = InterviewerCompany.objects.get_or_create(
        name=org_name,
        location=org_location,
    )
    action = "created" if created else "matched existing"
    logger.info(
        f"[Signal] InterviewerCompany {action}: '{company.name}' ({company.location}) "
        f"for interviewer user {user.id}"
    )
    return company


@receiver(post_save, sender=User, dispatch_uid='interviews.signals.link_interviewer_company')
def link_interviewer_company(sender, instance, created, **kwargs):
    """
    Fires after every Account save.

    Acts only when:
      • created=True         (new account)
      • role='interviewer'   (only interviewers have InterviewerProfiles)
      • _pending_org_data is present and is_consulting_firm=True

    Steps
    ─────
    1. Resolve the InterviewerCompany via _pending_org_data.
       Returns None for internal/individual interviewers — those are a no-op.
    2. get_or_create the InterviewerProfile (idempotent — safe if users app
       signal already created a bare profile row).
    3. Patch the profile with company + is_consulting_firm=True.
    """
    if not created:
        return

    if not instance.is_interviewer:
        return

    org_data = getattr(instance, '_pending_org_data', None)
    if not org_data or not org_data.get('is_consulting_firm'):
        # Internal / individual interviewer — no company work needed.
        # The bare profile was already created by the users app signal.
        return

    company = _resolve_interviewer_company(instance)
    if not company:
        return

    # Get or create the profile — the users app signal may have already
    # created it without company data; we patch it here.
    profile, profile_created = InterviewerProfile.objects.get_or_create(
        user=instance,
        defaults={
            'company':           company,
            'is_consulting_firm': True,
        },
    )

    if profile_created:
        logger.info(
            f"[Signal] InterviewerProfile created with company '{company.name}' "
            f"for consulting interviewer user {instance.id}"
        )
    else:
        # Profile exists (bare, from users app signal) — patch company data
        if profile.company_id != company.id or not profile.is_consulting_firm:
            profile.company            = company
            profile.is_consulting_firm = True
            profile.save(update_fields=['company', 'is_consulting_firm', 'updated_at'])
            logger.info(
                f"[Signal] InterviewerProfile patched with company '{company.name}' "
                f"for interviewer user {instance.id}"
            )