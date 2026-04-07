"""
apps/recruiters/services.py

Service layer for company, recruiter profile, and hiring team operations.

Registration flow note
──────────────────────
Company and RecruiterProfile creation at registration time is handled by
the post_save signal (signals.py), NOT by these services directly.
These services are for explicit API-driven creation (admin panel, dedicated
endpoints) where the caller has full control over the data.
"""
import logging

from .models import RecruiterProfile, Company, HiringTeam, HiringTeamMember

logger = logging.getLogger('apps.recruiters')


class CompanyService:

    @staticmethod
    def create_company(data: dict) -> Company:
        """
        Create a new company record from a validated data dict.
        Raises ValueError if a company with the same (name, location) already exists.
        """
        name     = data['name'].strip()
        location = data.get('location', '').strip()

        if Company.objects.filter(name=name, location=location).exists():
            raise ValueError(
                f"A company named '{name}' in '{location}' already exists."
            )

        company = Company.objects.create(
            name        =name,
            location    =location,
            website     =data.get('website', ''),
            description =data.get('description', ''),
            industry    =data.get('industry', ''),
            company_size=data.get('company_size', ''),
            logo_url    =data.get('logo_url', ''),
        )
        logger.info(f"[Service] Company created: '{company.name}' ({company.location})")
        return company

    @staticmethod
    def update_company(company: Company, data: dict) -> Company:
        """Partial update — only fields present in data are changed."""
        allowed = [
            'name', 'location', 'website', 'description',
            'industry', 'company_size', 'logo_url',
        ]
        updated = []
        for field in allowed:
            if field in data:
                setattr(company, field, data[field])
                updated.append(field)
        if updated:
            company.save(update_fields=updated + ['updated_at'])
        return company


class RecruiterService:

    @staticmethod
    def create_recruiter_profile(user, company: Company, **kwargs) -> RecruiterProfile:
        """
        Explicitly create a RecruiterProfile for an existing user.
        Used by admin-driven flows where the signal has not already created one.
        Raises ValueError if a profile already exists for this user.
        """
        if RecruiterProfile.objects.filter(user=user).exists():
            raise ValueError(
                f"A recruiter profile already exists for user {user.email}."
            )
        profile = RecruiterProfile.objects.create(user=user, company=company, **kwargs)
        logger.info(
            f"[Service] RecruiterProfile created for user {user.id} "
            f"(company='{company.name}')"
        )
        return profile

    @staticmethod
    def update_profile(profile: RecruiterProfile, data: dict) -> RecruiterProfile:
        """
        Partial update of a recruiter's own profile fields.
        company and user cannot be reassigned through this service.
        specializations should be passed as a comma-separated string
        (conversion from list is handled at the serializer layer).
        """
        allowed = [
            'job_title', 'department', 'bio', 'specializations',
            'phone', 'linkedin', 'avatar',
        ]
        updated = []
        for field in allowed:
            if field in data:
                setattr(profile, field, data[field])
                updated.append(field)
        if updated:
            profile.save(update_fields=updated + ['updated_at'])
        return profile


class HiringTeamService:

    @staticmethod
    def create_team(company: Company, name: str, description: str = '',
                    members: list | None = None) -> HiringTeam:
        """
        Create a hiring team for a company and optionally add initial members.
        members should be a list of RecruiterProfile instances.
        """
        team = HiringTeam.objects.create(
            company    =company,
            name       =name,
            description=description,
        )
        if members:
            for recruiter in members:
                HiringTeamMember.objects.get_or_create(team=team, recruiter=recruiter)

        logger.info(
            f"[Service] HiringTeam '{team.name}' created for company "
            f"'{company.name}' with {len(members or [])} initial member(s)."
        )
        return team

    @staticmethod
    def add_member(team: HiringTeam, recruiter: RecruiterProfile,
                   role: str = HiringTeamMember.Role.RECRUITER) -> HiringTeamMember:
        """Add a recruiter to a team. No-op if already a member (returns existing)."""
        member, created = HiringTeamMember.objects.get_or_create(
            team=team,
            recruiter=recruiter,
            defaults={'role': role},
        )
        if created:
            logger.info(
                f"[Service] {recruiter} added to team '{team.name}' as {role}."
            )
        return member

    @staticmethod
    def remove_member(team: HiringTeam, recruiter: RecruiterProfile) -> None:
        """Remove a recruiter from a team. Silent no-op if not a member."""
        deleted, _ = HiringTeamMember.objects.filter(
            team=team, recruiter=recruiter
        ).delete()
        if deleted:
            logger.info(f"[Service] {recruiter} removed from team '{team.name}'.")