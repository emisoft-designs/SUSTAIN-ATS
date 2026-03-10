# server/recruiters/services.py

from .models import RecruiterProfile, Company, HiringTeam


class RecruiterService:

    @staticmethod
    def create_recruiter(user, company):
        recruiter = RecruiterProfile.objects.create(
            user=user,
            company=company
        )
        return recruiter


class CompanyService:

    @staticmethod
    def create_company(data):

        company = Company.objects.create(
            name=data["name"],
            website=data.get("website"),
            description=data.get("description"),
            industry=data.get("industry"),
            company_size=data.get("company_size"),
            location=data.get("location")
        )

        return company


class HiringTeamService:

    @staticmethod
    def create_team(company, name):

        return HiringTeam.objects.create(
            company=company,
            name=name
        )