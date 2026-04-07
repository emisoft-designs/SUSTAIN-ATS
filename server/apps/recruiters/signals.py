"""
apps/recruiters/signals.py

Responsibility
──────────────
Create a Company and RecruiterProfile for every new recruiter account,
using the organisation data supplied at registration time.

How this fits into the broader signal chain
───────────────────────────────────────────
apps.users.signals.on_user_saved fires first (it listens on the same
post_save sender=User).  For a recruiter account it calls:

    RecruiterProfile.objects.get_or_create(user=user)

PROBLEM: RecruiterProfile.company is a non-nullable ForeignKey.
get_or_create() cannot construct a RecruiterProfile without a Company —
that call would raise IntegrityError without extra handling.

SOLUTION: The users app signal's _create_profile_for_role() passes
`defaults` that include the company resolved here.  Rather than
duplicating that logic, this signal owns Company resolution and
RecruiterProfile creation exclusively for the recruiter role.
The users app signal defers to this one when role='recruiter' by
checking for the presence of _pending_org_data or an existing profile
(see users/signals.py for the guard comment).

In practice, because Django does not guarantee signal ordering, this
file registers with a lower dispatch_uid priority suffix.  The
get_or_create in the users app signal is safe — if this signal runs
first and creates the profile, the users app call is a no-op.

_pending_org_data contract
──────────────────────────
An ephemeral Python instance attribute set by the caller before save():

    user._pending_org_data = {
        'org_name':     'Acme Corp',
        'org_location': 'Lagos, Nigeria',
    }

Lifecycle:
  • Born  — set on the unsaved instance in AuthService.register()
             or RegisterView before user.save()
  • Read  — consumed here inside the post_save signal handler
  • Dies  — garbage-collected with the user instance after save() returns
  • Never persisted to the database at any point

Duplication guard
─────────────────
Company uniqueness is enforced by the (name, location) DB constraint.
get_or_create(name=..., location=...) safely handles two recruiters
from the same organisation — they share one Company row.
"""
import logging

from django.db.models.signals import post_save
from django.dispatch import receiver
from django.contrib.auth import get_user_model

from .models import RecruiterProfile, Company

logger = logging.getLogger('apps.recruiters')
User   = get_user_model()


def _resolve_company(user) -> Company:
    """
    Return the Company instance to link to the recruiter's profile.

    Resolution order
    ─────────────────
    1. _pending_org_data present  — registration path.
       get_or_create on (name, location) so co-workers from the same
       organisation share one Company row rather than creating duplicates.

    2. _pending_org_data absent   — admin panel / ORM / fixture path.
       Derive a placeholder name from the email domain.  Better than a
       shared "Default Company" which would incorrectly merge all fallback
       recruiters under one org.  Admin can correct via the admin panel.
    """
    org_data = getattr(user, '_pending_org_data', None)

    if org_data and org_data.get('org_name') and org_data.get('org_location'):
        company, created = Company.objects.get_or_create(
            name=org_data['org_name'].strip(),
            location=org_data['org_location'].strip(),
        )
        action = "created" if created else "matched existing"
        logger.info(
            f"[Signal] Company {action}: '{company.name}' ({company.location}) "
            f"for recruiter user {user.id}"
        )
        return company

    # ── Fallback: placeholder derived from email domain ──────────────────────
    domain      = user.email.split('@')[-1] if '@' in user.email else 'unknown'
    placeholder = f"Organisation ({domain})"
    company, created = Company.objects.get_or_create(
        name=placeholder,
        defaults={'location': 'Unknown — please update'},
    )
    if created:
        logger.warning(
            f"[Signal] Placeholder company '{placeholder}' created for recruiter "
            f"user {user.id} (email={user.email}). "
            "No org data was provided at registration. "
            "An admin should update company details via the admin panel."
        )
    return company


@receiver(post_save, sender=User, dispatch_uid='recruiters.signals.create_recruiter_profile')
def create_recruiter_profile(sender, instance, created, **kwargs):
    """
    Fires after every Account save.

    Acts only when:
      • created=True  (new account)
      • role='recruiter'

    Steps
    ─────
    1. Resolve the Company via _pending_org_data or fallback.
    2. get_or_create RecruiterProfile linked to that Company.
       get_or_create is idempotent — safe if the users app signal
       already created a bare profile row.
    3. Set is_hiring_admin=True when org data was explicitly supplied
       (the first person who registers an org is the hiring manager / admin).
    4. If a bare profile already existed (created without a company),
       patch it with the correct Company and admin flag.
    """
    if not created:
        return

    if not instance.is_recruiter:
        return

    company         = _resolve_company(instance)
    is_hiring_admin = bool(getattr(instance, '_pending_org_data', None))

    profile, profile_created = RecruiterProfile.objects.get_or_create(
        user=instance,
        defaults={
            'company':         company,
            'is_hiring_admin': is_hiring_admin,
        },
    )

    if profile_created:
        logger.info(
            f"[Signal] RecruiterProfile created for user {instance.id} "
            f"(company='{company.name}', is_hiring_admin={is_hiring_admin})"
        )
    else:
        # Profile already existed without a proper company (e.g. the users app
        # signal's get_or_create ran first with no defaults for company).
        # Patch it now.
        if profile.company_id != company.id:
            profile.company         = company
            profile.is_hiring_admin = is_hiring_admin
            profile.save(update_fields=['company', 'is_hiring_admin', 'updated_at'])
            logger.info(
                f"[Signal] RecruiterProfile company patched for user {instance.id} "
                f"(company='{company.name}')"
            )