"""
server/core/management/commands/seed.py

Seed the database with realistic STEM fake data for development and testing.

Usage:
    python manage.py seed                   # seed all data (50 candidates default)
    python manage.py seed --flush           # wipe seeded data first, then re-seed
    python manage.py seed --candidates 30   # override candidate count
    python manage.py seed --output /tmp/c.json  # custom credentials output path

Creates:
    - 10 STEM companies
    - 10 recruiters (one per company, each posts 8 jobs = 80 jobs)
    - 50 candidates with varied profiles covering edge cases:
        incomplete profiles, passive candidates, juniors, seniors,
        failed/manual-review verifications, various notice periods
    - 8 admins, 2 super admins, 8 interviewers, 8 board members
    - Applications spread across all pipeline stages
    - Match scores, interview processes, onboarding tasks, notifications

Credentials output:
    After seeding, seed_credentials.json is written to the project root
    (override with --output). Contains email + password for every seeded user,
    grouped by role. If SUPABASE_JWT_SECRET is set, a long-lived HS256 Bearer
    token is generated per user for direct API testing via Postman/curl.

Password:  Sustain@seed2025  (same for every seeded user)
Note:      Add seed_credentials.json to .gitignore — never commit credentials.
"""

import json
import random
import time
import uuid
from datetime import date, timedelta
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand
from django.db import transaction
from django.db.models.signals import post_save
from django.utils import timezone
from faker import Faker

fake = Faker("en_GB")
Faker.seed(42)
random.seed(42)

# ── Auth constants ─────────────────────────────────────────────────────────────
# UUID namespace for stable, deterministic supabase_uid values derived from email.
# Tokens stay valid across --flush + re-seed runs because the UID never changes.
_SEED_NS = uuid.UUID("6ba7b810-9dad-11d1-80b4-00c04fd430c8")
SEED_PASSWORD = "Sustain@seed2025"


# ── STEM Data ─────────────────────────────────────────────────────────────────

STEM_COMPANIES = [
    {
        "name": "QuantumCore Systems",
        "industry": "Deep Tech / Quantum Computing",
        "description": "Pioneering quantum computing hardware and algorithms for enterprise optimization problems.",
        "company_size": "201-500",
        "location": "Cambridge, UK",
        "website": "https://quantumcore.example.com",
    },
    {
        "name": "BioSynth Innovations",
        "industry": "Biotechnology",
        "description": "Developing next-generation synthetic biology platforms for therapeutics and industrial bioprocesses.",
        "company_size": "51-200",
        "location": "Oxford, UK",
        "website": "https://biosynth.example.com",
    },
    {
        "name": "NeuralPath Labs",
        "industry": "Artificial Intelligence",
        "description": "Building foundation models and MLOps infrastructure for real-world AI deployment at scale.",
        "company_size": "201-500",
        "location": "London, UK",
        "website": "https://neuralpath.example.com",
    },
    {
        "name": "EnviroTech Solutions",
        "industry": "Environmental Engineering",
        "description": "Engineering sustainable solutions for water treatment, air quality monitoring, and carbon capture.",
        "company_size": "51-200",
        "location": "Manchester, UK",
        "website": "https://envirotech.example.com",
    },
    {
        "name": "CyberShield Security",
        "industry": "Cybersecurity",
        "description": "Delivering advanced threat detection, zero-trust architecture, and incident response services.",
        "company_size": "501-1000",
        "location": "Edinburgh, UK",
        "website": "https://cybershield.example.com",
    },
    {
        "name": "AstroMechanics Ltd",
        "industry": "Aerospace Engineering",
        "description": "Designing propulsion systems, guidance software, and satellite platforms for the new space economy.",
        "company_size": "201-500",
        "location": "Bristol, UK",
        "website": "https://astromechanics.example.com",
    },
    {
        "name": "GenomeX Research",
        "industry": "Genomics / Bioinformatics",
        "description": "Accelerating genomic medicine through high-throughput sequencing analysis and CRISPR research.",
        "company_size": "51-200",
        "location": "Cambridge, UK",
        "website": "https://genomex.example.com",
    },
    {
        "name": "DataPulse Analytics",
        "industry": "Data Science / Analytics",
        "description": "Transforming enterprise data into competitive intelligence through real-time analytics pipelines.",
        "company_size": "201-500",
        "location": "London, UK",
        "website": "https://datapulse.example.com",
    },
    {
        "name": "RoboFlex Engineering",
        "industry": "Robotics / Automation",
        "description": "Developing autonomous robotic systems for industrial manufacturing and logistics automation.",
        "company_size": "51-200",
        "location": "Sheffield, UK",
        "website": "https://roboflex.example.com",
    },
    {
        "name": "GreenGrid Energy",
        "industry": "Renewable Energy / Power Engineering",
        "description": "Engineering smart grid infrastructure and battery storage solutions for the net-zero transition.",
        "company_size": "201-500",
        "location": "Leeds, UK",
        "website": "https://greengrid.example.com",
    },
]

JOBS_PER_COMPANY = [
    # QuantumCore Systems
    [
        ("Quantum Algorithm Engineer", "quantum computing", "senior"),
        ("Quantum Hardware Physicist", "quantum computing", "senior"),
        ("Cryogenic Systems Engineer", "hardware engineering", "mid"),
        ("Quantum Error Correction Researcher", "research", "senior"),
        ("Quantum Software Developer", "software engineering", "mid"),
        ("Quantum Optics Scientist", "research", "senior"),
        ("Quantum DevOps Engineer", "devops", "mid"),
        ("Quantum Systems Architect", "systems architecture", "lead"),
    ],
    # BioSynth Innovations
    [
        ("Synthetic Biologist", "biotech", "senior"),
        ("Bioprocess Engineer", "chemical engineering", "mid"),
        ("Protein Engineering Scientist", "research", "senior"),
        ("Bioinformatics Analyst", "bioinformatics", "mid"),
        ("Regulatory Affairs Specialist (Biotech)", "regulatory", "mid"),
        ("Fermentation Process Engineer", "biotech", "mid"),
        ("Computational Biology Lead", "bioinformatics", "lead"),
        ("Lab Automation Engineer", "lab tech", "mid"),
    ],
    # NeuralPath Labs
    [
        ("Senior Machine Learning Engineer", "machine learning", "senior"),
        ("MLOps Platform Engineer", "devops", "senior"),
        ("Computer Vision Researcher", "machine learning", "senior"),
        ("NLP Engineer", "machine learning", "mid"),
        ("AI Infrastructure Architect", "systems architecture", "lead"),
        ("Deep Learning Research Scientist", "research", "senior"),
        ("Data Engineer (AI Platform)", "data engineering", "mid"),
        ("Responsible AI Analyst", "ai governance", "mid"),
    ],
    # EnviroTech Solutions
    [
        ("Environmental Systems Engineer", "environmental engineering", "senior"),
        ("Water Treatment Process Engineer", "chemical engineering", "mid"),
        ("Carbon Capture Research Scientist", "research", "senior"),
        ("Air Quality Monitoring Engineer", "environmental engineering", "mid"),
        ("GIS & Remote Sensing Analyst", "data analysis", "mid"),
        ("Environmental Data Scientist", "data science", "mid"),
        ("Remediation Project Engineer", "civil engineering", "senior"),
        ("Sustainability Technology Lead", "sustainability", "lead"),
    ],
    # CyberShield Security
    [
        ("Senior Penetration Tester", "cybersecurity", "senior"),
        ("Threat Intelligence Analyst", "cybersecurity", "mid"),
        ("Zero Trust Architecture Engineer", "network security", "senior"),
        ("Security Operations Center (SOC) Lead", "cybersecurity", "lead"),
        ("Cloud Security Engineer", "cloud security", "senior"),
        ("Malware Reverse Engineer", "cybersecurity", "senior"),
        ("Identity & Access Management Engineer", "cybersecurity", "mid"),
        ("Cryptography Engineer", "cybersecurity", "senior"),
    ],
    # AstroMechanics Ltd
    [
        ("Propulsion Systems Engineer", "aerospace", "senior"),
        ("Guidance, Navigation & Control (GNC) Engineer", "aerospace", "senior"),
        ("Satellite Systems Engineer", "aerospace", "mid"),
        ("Aerospace Software Engineer (Embedded)", "software engineering", "senior"),
        ("Structural Analysis Engineer (FEA)", "mechanical engineering", "mid"),
        ("Avionics Hardware Engineer", "hardware engineering", "senior"),
        ("Mission Planning Software Developer", "software engineering", "mid"),
        ("Thermal Systems Engineer", "aerospace", "mid"),
    ],
    # GenomeX Research
    [
        ("Genomics Bioinformatician", "bioinformatics", "senior"),
        ("CRISPR Research Scientist", "research", "senior"),
        ("Next-Generation Sequencing (NGS) Analyst", "bioinformatics", "mid"),
        ("Clinical Genomics Specialist", "genomics", "senior"),
        ("Computational Genomics Engineer", "bioinformatics", "senior"),
        ("Population Genetics Researcher", "research", "senior"),
        ("Genome Assembly Software Developer", "software engineering", "mid"),
        ("Biostatistics Analyst", "data analysis", "mid"),
    ],
    # DataPulse Analytics
    [
        ("Senior Data Scientist", "data science", "senior"),
        ("Data Platform Engineer", "data engineering", "senior"),
        ("Business Intelligence Architect", "data analytics", "lead"),
        ("Real-Time Streaming Engineer (Kafka/Flink)", "data engineering", "senior"),
        ("Analytics Engineer (dbt)", "data engineering", "mid"),
        ("Data Governance Lead", "data governance", "lead"),
        ("Product Analytics Manager", "data analytics", "senior"),
        ("Quantitative Research Analyst", "data science", "mid"),
    ],
    # RoboFlex Engineering
    [
        ("Robotics Software Engineer (ROS2)", "robotics", "senior"),
        ("Autonomous Systems Engineer", "robotics", "senior"),
        ("Computer Vision Engineer (Robotics)", "machine learning", "senior"),
        ("Motion Planning Algorithm Developer", "robotics", "mid"),
        ("Robot Hardware Integration Engineer", "hardware engineering", "mid"),
        ("Simulation & Digital Twin Engineer", "software engineering", "mid"),
        ("Industrial Automation Engineer", "automation", "senior"),
        ("Robotics Safety & Compliance Engineer", "robotics", "mid"),
    ],
    # GreenGrid Energy
    [
        ("Power Systems Engineer", "electrical engineering", "senior"),
        ("Battery Storage Design Engineer", "power engineering", "senior"),
        ("Smart Grid Software Developer", "software engineering", "mid"),
        ("Wind Energy Systems Engineer", "renewable energy", "senior"),
        ("Solar PV Design & Integration Engineer", "renewable energy", "mid"),
        ("Energy Storage Electrochemist", "research", "senior"),
        ("SCADA & Control Systems Engineer", "automation", "senior"),
        ("Grid Stability & Power Electronics Engineer", "electrical engineering", "lead"),
    ],
]

STEM_SKILLS = [
    "Python", "Rust", "C++", "C", "MATLAB", "R", "Julia", "Fortran",
    "TensorFlow", "PyTorch", "Scikit-learn", "JAX", "Keras",
    "Kubernetes", "Docker", "Terraform", "Ansible", "Helm",
    "AWS", "Azure", "GCP", "Oracle Cloud",
    "PostgreSQL", "MongoDB", "ClickHouse", "Redis", "Cassandra", "Neo4j",
    "Apache Kafka", "Apache Spark", "Apache Flink", "dbt", "Airflow",
    "NumPy", "Pandas", "SciPy", "Matplotlib", "Seaborn",
    "OpenCV", "PCL", "ROS", "ROS2", "Gazebo",
    "VHDL", "Verilog", "FPGA programming",
    "SolidWorks", "CATIA", "AutoCAD", "ANSYS", "Abaqus",
    "MATLAB Simulink", "LabVIEW", "SCADA",
    "Bioinformatics", "Genomics", "CRISPR", "NGS analysis",
    "Biopython", "Bioconductor", "BLAST", "Galaxy",
    "Network security", "Penetration testing", "Metasploit", "Burp Suite",
    "SIEM", "Splunk", "Wireshark", "Nessus",
    "FEA", "CFD", "Computational fluid dynamics",
    "Signal processing", "DSP", "Embedded C", "RTOS",
    "SQL", "GraphQL", "REST APIs", "gRPC", "Protobuf",
    "Git", "CI/CD", "GitHub Actions", "Jenkins",
    "Linux", "Bash scripting", "PowerShell",
    "Machine learning", "Deep learning", "NLP", "Computer vision",
    "Reinforcement learning", "LLMs", "RAG", "LangChain",
    "Power electronics", "Battery management systems", "PLC programming",
    "pgvector", "Pinecone", "Weaviate",
    "Quantum circuits", "Qiskit", "Cirq", "Q#",
]

STEM_UNIVERSITIES = [
    "University of Cambridge", "University of Oxford", "Imperial College London",
    "University College London", "University of Edinburgh", "University of Manchester",
    "University of Bristol", "University of Warwick", "University of Southampton",
    "King's College London", "University of Glasgow", "University of Sheffield",
    "ETH Zurich", "Technical University of Munich", "Delft University of Technology",
    "MIT", "Stanford University", "Carnegie Mellon University", "Caltech",
    "Georgia Tech", "University of Toronto", "National University of Singapore",
]

STEM_DEGREES = [
    "BEng Computer Science", "MEng Computer Science",
    "BSc Mathematics", "MSc Mathematics", "PhD Mathematics",
    "BEng Electrical Engineering", "MEng Electrical Engineering",
    "BSc Physics", "MSc Physics", "PhD Physics",
    "BEng Mechanical Engineering", "MEng Mechanical Engineering",
    "BSc Chemistry", "MChem Chemistry", "PhD Chemistry",
    "BSc Biochemistry", "MSc Biochemistry",
    "BSc Bioinformatics", "MSc Bioinformatics",
    "BSc Data Science", "MSc Data Science",
    "MSc Artificial Intelligence", "MSc Machine Learning",
    "BEng Aerospace Engineering", "MEng Aerospace Engineering",
    "MSc Cybersecurity", "MSc Information Security",
    "BSc Environmental Science", "MSc Environmental Engineering",
    "MSc Quantum Technology", "PhD Computer Science",
    "BEng Robotics", "MEng Robotics and Autonomous Systems",
    "MSc Power Systems Engineering",
]

STEM_CERTIFICATIONS = [
    ("AWS Certified Solutions Architect", "Amazon Web Services"),
    ("Google Professional Data Engineer", "Google Cloud"),
    ("CKA: Certified Kubernetes Administrator", "CNCF"),
    ("CISSP: Certified Information Systems Security Professional", "ISC²"),
    ("CEH: Certified Ethical Hacker", "EC-Council"),
    ("AWS Certified Machine Learning Specialty", "Amazon Web Services"),
    ("Microsoft Azure AI Engineer Associate", "Microsoft"),
    ("Google Professional ML Engineer", "Google Cloud"),
    ("CompTIA Security+", "CompTIA"),
    ("Certified Data Scientist (CDS)", "DASCA"),
    ("TensorFlow Developer Certificate", "Google"),
    ("Chartered Engineer (CEng)", "Engineering Council UK"),
    ("PMI Project Management Professional", "PMI"),
    ("ISO 27001 Lead Implementer", "PECB"),
    ("Certified Kubernetes Security Specialist", "CNCF"),
    ("HashiCorp Terraform Associate", "HashiCorp"),
    ("GCP Professional Cloud Architect", "Google Cloud"),
    ("Deep Learning Specialization", "Coursera / DeepLearning.AI"),
    ("OSCP: Offensive Security Certified Professional", "Offensive Security"),
    ("Bioinformatics Specialization Certificate", "Coursera / UCSD"),
]

STEM_JOB_BENEFITS = [
    "Private health insurance", "Dental & vision coverage", "Annual learning budget (£2,000)",
    "Flexible remote working", "Stock options / equity", "Generous pension scheme",
    "Enhanced parental leave (26 weeks)", "Home office setup allowance",
    "Conference & training budget", "Electric vehicle salary sacrifice scheme",
    "Cycle to work scheme", "Free lunch on-site", "Mental health support",
    "Quarterly team offsites", "Open-source contribution time (10%)",
    "Gym membership subsidy", "30 days annual leave + bank holidays",
]

LANGUAGES = [
    ("English", "native"), ("Mandarin", "fluent"), ("French", "advanced"),
    ("German", "advanced"), ("Spanish", "intermediate"), ("Arabic", "intermediate"),
    ("Hindi", "fluent"), ("Portuguese", "intermediate"), ("Japanese", "basic"),
    ("Swahili", "intermediate"), ("Dutch", "advanced"), ("Russian", "basic"),
    ("Korean", "intermediate"), ("Italian", "advanced"),
]

RECRUITER_TITLES = [
    "Head of Talent Acquisition", "Senior Technical Recruiter",
    "Engineering Recruiter", "STEM Talent Partner",
    "Research & Technology Recruiter", "Director of People Operations",
    "Lead Technical Recruiter", "Principal Talent Acquisition Partner",
    "VP of Human Resources", "Talent Acquisition Manager",
]

INTERVIEWER_DEPARTMENTS = [
    "Engineering", "Research", "Data Science", "Security", "Infrastructure",
    "Product", "Architecture", "DevOps", "Bioinformatics", "Robotics",
]

BOARD_ROLES_DATA = [
    ("funder", "Managing Partner", "Apex Ventures"),
    ("chair", "Board Chair", "QuantumCore Systems"),
    ("project_manager", "Overall Programme Director", "UK Research & Innovation"),
    ("executive", "Chief Strategy Officer", "BioSynth Innovations"),
    ("non_executive", "Non-Executive Director", "GreenGrid Energy"),
    ("advisor", "Strategic Technology Advisor", "NeuralPath Labs"),
    ("executive", "Chief Technology Officer", "DataPulse Analytics"),
    ("funder", "Investment Director", "STEM Growth Capital"),
]

ADMIN_DEPARTMENTS = [
    "People & Talent", "HR Operations", "Compliance", "Platform Operations",
    "User Management", "Content & Policy", "Legal & Risk", "System Administration",
]

# ── Additional data for second-pass seeding ───────────────────────────────────

# (title, category) tuples for onboarding tasks
ONBOARDING_TASKS = [
    ("Complete and sign employment contract", "documentation"),
    ("Submit right-to-work documentation", "documentation"),
    ("IT equipment setup and systems access provisioning", "it_setup"),
    ("Company induction and orientation session", "orientation"),
    ("Payroll, pension and benefits enrolment", "documentation"),
    ("Health, safety and compliance training", "orientation"),
    ("Set up development environment and toolchain", "it_setup"),
    ("Introduction meetings with team leads", "orientation"),
    ("Review employee handbook and company policies", "documentation"),
    ("Apply for work visa and sponsorship", "visa"),
    ("Book relocation travel and temporary accommodation", "travel"),
    ("Submit background check consent form", "documentation"),
]

# (question_text, question_type)  — type choices: written | verbal | both
INTERVIEW_QUESTIONS = [
    ("Describe a technically challenging problem you solved and the approach you took.", "written"),
    ("How do you stay current with emerging technologies in your field?", "verbal"),
    ("Walk me through a project you led from inception to delivery.", "both"),
    ("How do you handle technical disagreements with senior colleagues?", "verbal"),
    ("Describe your experience designing systems for high availability and fault tolerance.", "written"),
    ("How would you approach debugging a critical production incident under pressure?", "verbal"),
    ("What CI/CD and automated testing practices do you consider non-negotiable?", "written"),
    ("Describe a time you had to make a technical trade-off due to time or budget constraints.", "both"),
    ("How do you approach code review and knowledge sharing within a team?", "verbal"),
    ("What is your philosophy on technical documentation and runbooks?", "written"),
    ("Describe your experience with distributed systems and data consistency challenges.", "written"),
    ("How do you evaluate and safely introduce new tools or frameworks to a production system?", "both"),
]

# Candidate archetypes — index mod determines archetype to cover edge cases
# 0=standard  1=passive(not looking)  2=junior  3=senior-specialist  4=incomplete
_CANDIDATE_ARCHETYPES = [
    # (is_open_to_work, years_exp_range, notice_choices, profile_completed, v_status_pool)
    (True,  (2, 10), [0, 14, 30],     True,  ["pending", "in_progress", "verified"]),   # standard
    (False, (5, 12), [60, 90],         True,  ["verified"]),                              # passive
    (True,  (0, 2),  [0, 14],         True,  ["pending", "in_progress"]),                # junior
    (True,  (12, 18),[30, 60, 90],    True,  ["verified"]),                              # senior
    (False, (1, 5),  [30],            False, ["pending"]),                               # incomplete
]


class Command(BaseCommand):
    help = "Seed the database with STEM fake data for development and testing."

    def add_arguments(self, parser):
        parser.add_argument(
            "--flush",
            action="store_true",
            help="Delete all previously seeded data before re-seeding.",
        )
        parser.add_argument("--candidates", type=int, default=50)
        parser.add_argument("--jobs",       type=int, default=80)
        parser.add_argument(
            "--output",
            default=None,
            metavar="PATH",
            help="Credentials JSON output path (default: <project_root>/seed_credentials.json).",
        )

    def handle(self, *args, **options):
        if options["flush"]:
            self._flush()

        self._creds: list[dict] = []  # populated by _make_user

        self.stdout.write(self.style.MIGRATE_HEADING("\n[seed] Starting STEM data seed...\n"))

        with transaction.atomic():
            self._disable_profile_signal()
            try:
                companies    = self._seed_companies()
                recruiters   = self._seed_recruiters(companies)
                jobs         = self._seed_jobs(recruiters, options["jobs"])
                candidates   = self._seed_candidates(options["candidates"])
                admins       = self._seed_admins()
                interviewers = self._seed_interviewers()
                board        = self._seed_board_members()
                super_admins = self._seed_super_admins()

                # Second-pass: entities that require users + jobs to exist
                applications = self._seed_applications(candidates, jobs, recruiters)
                self._seed_match_scores(candidates, jobs)
                self._seed_interview_processes(applications, interviewers)
                self._seed_onboarding(applications)
                self._seed_notifications(
                    candidates + admins + [r[0] for r in recruiters],
                    applications,
                )
            finally:
                self._enable_profile_signal()

        output_path = (
            Path(options["output"])
            if options["output"]
            else Path(settings.BASE_DIR) / "seed_credentials.json"
        )
        self._write_credentials(output_path)

        self.stdout.write(self.style.SUCCESS("\n[seed] Done. ✓\n"))

    # ── Flush ─────────────────────────────────────────────────────────────────

    def _flush(self):
        from django.contrib.auth import get_user_model
        User = get_user_model()
        self.stdout.write(self.style.WARNING("[seed] Flushing seeded data..."))
        deleted, _ = User.objects.filter(email__endswith="@seed.sustain.dev").delete()
        from apps.recruiters.models import Company
        Company.objects.filter(website__endswith=".example.com").delete()
        self.stdout.write(self.style.WARNING(
            f"[seed] Flushed {deleted} seeded users and their related data."
        ))

    # ── Signal management ─────────────────────────────────────────────────────

    def _disable_profile_signal(self):
        """
        Disconnect every post_save(sender=User) signal that auto-creates profiles
        or provisions Supabase accounts.  Each must be disconnected by its
        dispatch_uid (the key Django uses when uid is registered); passing only
        the function reference is not sufficient.
        """
        from django.contrib.auth import get_user_model
        User = get_user_model()

        from apps.users.signals import create_profile_on_user_save
        post_save.disconnect(
            create_profile_on_user_save, sender=User,
            dispatch_uid='users.signals.on_user_saved',
        )

        from apps.recruiters.signals import create_recruiter_profile
        post_save.disconnect(
            create_recruiter_profile, sender=User,
            dispatch_uid='recruiters.signals.create_recruiter_profile',
        )

        from apps.interviews.signals import link_interviewer_company
        post_save.disconnect(
            link_interviewer_company, sender=User,
            dispatch_uid='interviews.signals.link_interviewer_company',
        )

        from apps.analytics.signals import audit_user_created_or_updated
        post_save.disconnect(audit_user_created_or_updated, sender=User)

    def _enable_profile_signal(self):
        """Reconnect all signals disabled by _disable_profile_signal."""
        from django.contrib.auth import get_user_model
        User = get_user_model()

        from apps.users.signals import create_profile_on_user_save
        post_save.connect(
            create_profile_on_user_save, sender=User,
            dispatch_uid='users.signals.on_user_saved',
        )

        from apps.recruiters.signals import create_recruiter_profile
        post_save.connect(
            create_recruiter_profile, sender=User,
            dispatch_uid='recruiters.signals.create_recruiter_profile',
        )

        from apps.interviews.signals import link_interviewer_company
        post_save.connect(
            link_interviewer_company, sender=User,
            dispatch_uid='interviews.signals.link_interviewer_company',
        )

        from apps.analytics.signals import audit_user_created_or_updated
        post_save.connect(audit_user_created_or_updated, sender=User)

    # ── Helpers ───────────────────────────────────────────────────────────────

    def _make_user(self, role, first_name=None, last_name=None, index=0):
        from django.contrib.auth import get_user_model
        User = get_user_model()
        first = first_name or fake.first_name()
        last  = last_name  or fake.last_name()
        slug  = f"{first.lower()}.{last.lower()}{index}"
        email = f"{slug}@seed.sustain.dev"

        # Deterministic uid: UUID5(namespace, email) → same value every run for the
        # same email, so generated JWT tokens remain valid after --flush + re-seed.
        supabase_uid = uuid.uuid5(_SEED_NS, email)

        user = User.objects.create(
            email=email,
            first_name=first,
            last_name=last,
            role=role,
            supabase_uid=supabase_uid,
            is_active=True,
            is_verified=True,
        )
        user.set_password(SEED_PASSWORD)
        user.save(update_fields=["password"])

        self._creds.append({
            "role":         role,
            "full_name":    f"{first} {last}",
            "email":        email,
            "password":     SEED_PASSWORD,
            "supabase_uid": str(supabase_uid),
        })
        return user

    def _pick_skills(self, n=6):
        return random.sample(STEM_SKILLS, min(n, len(STEM_SKILLS)))

    def _random_past_date(self, years_back_min=1, years_back_max=10):
        days = random.randint(years_back_min * 365, years_back_max * 365)
        return date.today() - timedelta(days=days)

    # ── Companies ─────────────────────────────────────────────────────────────

    def _seed_companies(self):
        from apps.recruiters.models import Company
        companies = []
        for data in STEM_COMPANIES:
            company, _ = Company.objects.get_or_create(
                name=data["name"],
                defaults={
                    "website":      data["website"],
                    "description":  data["description"],
                    "industry":     data["industry"],
                    "company_size": data["company_size"],
                    "location":     data["location"],
                },
            )
            companies.append(company)
        self.stdout.write(f"  [companies]    {len(companies)} STEM companies ready.")
        return companies

    # ── Recruiters ────────────────────────────────────────────────────────────

    def _seed_recruiters(self, companies):
        from apps.recruiters.models import RecruiterProfile
        recruiters = []
        for i, company in enumerate(companies):
            user = self._make_user("recruiter", index=i)
            profile, _ = RecruiterProfile.objects.get_or_create(
                user=user,
                defaults={
                    "company":          company,
                    "job_title":        RECRUITER_TITLES[i % len(RECRUITER_TITLES)],
                    "phone":            fake.phone_number()[:30],
                    "linkedin":         f"https://linkedin.com/in/{user.first_name.lower()}-{user.last_name.lower()}",
                    "is_hiring_admin":  i == 0,
                },
            )
            recruiters.append((user, profile, company))
        self.stdout.write(f"  [recruiters]   {len(recruiters)} recruiters created.")
        return recruiters

    # ── Jobs ──────────────────────────────────────────────────────────────────

    def _seed_jobs(self, recruiters, total_jobs):
        from apps.jobs.models import JobPost

        jobs = []
        for i, (user, profile, company) in enumerate(recruiters):
            job_list = JOBS_PER_COMPANY[i % len(JOBS_PER_COMPANY)]
            for title, dept, level in job_list:
                skills     = self._pick_skills(random.randint(5, 9))
                salary_min = random.choice([45000, 55000, 65000, 75000, 85000, 95000])
                salary_max = salary_min + random.choice([10000, 15000, 20000, 25000])
                deadline   = timezone.now() + timedelta(days=random.randint(14, 90))

                responsibilities = [
                    f"Design and implement {random.choice(skills)}-based solutions for {dept} challenges.",
                    f"Collaborate with cross-functional teams on {company.name} technical roadmap.",
                    "Conduct code reviews and maintain engineering standards.",
                    "Produce technical documentation and present findings to stakeholders.",
                    f"Research emerging {dept} technologies and evaluate their applicability.",
                    "Mentor junior engineers and contribute to team knowledge base.",
                ]
                requirements = [
                    f"{random.randint(3, 8)}+ years of experience in {dept}.",
                    f"Strong proficiency in {', '.join(skills[:3])}.",
                    "Degree in a relevant STEM discipline (Engineering, Computer Science, Physics, or equivalent).",
                    f"Experience with {random.choice(skills)} in a production environment.",
                    "Excellent problem-solving skills and attention to detail.",
                    "Ability to communicate complex technical concepts clearly.",
                ]

                job = JobPost.objects.create(
                    recruiter=user,
                    title=title,
                    description=(
                        f"{company.name} is seeking a {title} to join our {dept} team. "
                        f"{company.description} "
                        f"You will work on cutting-edge {dept} problems at the intersection of "
                        f"technology and real-world impact. This is an exceptional opportunity for "
                        f"an experienced {title.split(' ')[-1]} to shape the future of {company.industry}."
                    ),
                    company_name=company.name,
                    department=dept,
                    location=company.location,
                    remote=random.choice([True, False]),
                    job_type=random.choice(["full_time", "full_time", "full_time", "contract"]),
                    experience_level=level,
                    salary_min=salary_min,
                    salary_max=salary_max,
                    currency="GBP",
                    responsibilities=responsibilities,
                    requirements=requirements,
                    benefits=random.sample(STEM_JOB_BENEFITS, 6),
                    required_skills=skills,
                    deadline=deadline,
                    is_active=True,
                    is_published=True,
                )
                jobs.append(job)

        self.stdout.write(f"  [jobs]         {len(jobs)} STEM jobs created.")
        return jobs

    # ── Candidates ────────────────────────────────────────────────────────────

    def _seed_candidates(self, count):
        from apps.candidates.models import (
            CandidateProfile, Skill, CandidateSkill,
            WorkExperience, Education, Project,
            Certification, CandidateLanguage, CandidateVerification,
        )

        candidates = []

        for i in range(count):
            user = self._make_user("candidate", index=i)

            # ── Archetype selection ────────────────────────────────────────
            # Cycle through 5 archetypes to ensure good edge-case coverage.
            # 0=standard  1=passive  2=junior  3=senior-specialist  4=incomplete
            archetype_idx = i % len(_CANDIDATE_ARCHETYPES)
            open_to_work, exp_range, notice_opts, profile_completed, v_pool = (
                _CANDIDATE_ARCHETYPES[archetype_idx]
            )

            # Sprinkle in rare statuses that don't appear in the archetype pool
            if i % 17 == 0:
                v_pool = ["failed"]
            elif i % 13 == 0:
                v_pool = ["manual_review"]

            years_exp     = random.randint(*exp_range)
            notice_period = random.choice(notice_opts)
            v_status      = random.choice(v_pool)
            is_verified   = (v_status == "verified")

            is_incomplete = not profile_completed

            # ── Profile ───────────────────────────────────────────────────
            specialisms = [
                "Software Engineer", "Data Scientist", "ML Engineer", "Bioinformatician",
                "Robotics Engineer", "Cybersecurity Analyst", "Cloud Architect",
                "Research Scientist", "Platform Engineer", "Systems Engineer",
            ]
            levels = ["Senior", "Lead", "Principal", "Staff", ""]
            headline = (
                f"{random.choice(levels)} {random.choice(specialisms)}".strip()
                if not is_incomplete else ""
            )
            bio = (
                f"{user.first_name} is a STEM professional with {years_exp} years of experience "
                f"building {random.choice(['scalable distributed systems', 'ML pipelines', 'genomics tools', 'robotic control systems', 'cybersecurity frameworks', 'renewable energy models'])}. "
                f"Committed to {random.choice(['open science', 'sustainable technology', 'AI safety', 'net-zero engineering'])}."
                if not is_incomplete else ""
            )

            profile, _ = CandidateProfile.objects.update_or_create(
                user=user,
                defaults=dict(
                    headline=headline,
                    bio=bio,
                    phone=fake.phone_number()[:20] if not is_incomplete else "",
                    location=random.choice([
                        "London, UK", "Cambridge, UK", "Manchester, UK", "Edinburgh, UK",
                        "Bristol, UK", "Oxford, UK", "Leeds, UK", "Sheffield, UK",
                    ]),
                    website=(
                        f"https://{user.first_name.lower()}{user.last_name.lower()}.dev"
                        if not is_incomplete else ""
                    ),
                    github=(
                        f"https://github.com/{user.first_name.lower()}{user.last_name.lower()}"
                        if not is_incomplete else ""
                    ),
                    linkedin=(
                        f"https://linkedin.com/in/{user.first_name.lower()}-{user.last_name.lower()}"
                        if not is_incomplete else ""
                    ),
                    total_experience_years=years_exp,
                    resume_url=(
                        f"https://cdn.seed.sustain.dev/resumes/{user.id}.pdf"
                        if not is_incomplete else ""
                    ),
                    profile_completed=profile_completed,
                    is_open_to_work=open_to_work,
                    notice_period_days=notice_period,
                    is_verified=is_verified,
                ),
            )

            if not is_incomplete:
                n_skills = random.randint(3, 4) if archetype_idx == 2 else random.randint(5, 10)
                chosen_skills = self._pick_skills(n_skills)

                # Skills
                for skill_name in chosen_skills:
                    skill_obj, _ = Skill.objects.get_or_create(name=skill_name)
                    CandidateSkill.objects.get_or_create(
                        candidate=profile,
                        skill=skill_obj,
                        defaults={
                            "level": random.choice(["beginner", "intermediate", "advanced", "expert"]),
                            "years_experience": random.randint(1, max(1, min(years_exp, 8))),
                        },
                    )

                # Work experience (1 role for juniors, 2-4 for others)
                n_jobs = 1 if archetype_idx == 2 else random.randint(2, 4)
                for j in range(n_jobs):
                    is_current = (j == 0) and open_to_work is False or (j == 0 and random.random() > 0.3)
                    start = self._random_past_date(1 + j * 2, 3 + j * 2)
                    end   = None if is_current else (start + timedelta(days=random.randint(365, 1095)))
                    WorkExperience.objects.create(
                        candidate=profile,
                        title=random.choice([
                            "Software Engineer", "Senior Engineer", "Research Scientist",
                            "Data Engineer", "ML Engineer", "Platform Engineer",
                            "Systems Engineer", "Analyst", "Lead Engineer",
                        ]),
                        company=fake.company(),
                        location=fake.city() + ", UK",
                        start_date=start,
                        end_date=end,
                        current=is_current and end is None,
                        description=(
                            f"Worked on {random.choice(chosen_skills)}-based systems. "
                            f"Reduced latency by {random.randint(15, 60)}% through architecture improvements. "
                            f"Collaborated with a team of {random.randint(2, 8)} engineers."
                        ),
                    )

                # Education (1 degree for juniors/incomplete, 1-2 for others)
                n_degrees = 1 if archetype_idx in (2, 4) else random.randint(1, 2)
                for k in range(n_degrees):
                    degree     = random.choice(STEM_DEGREES)
                    start_year = date.today().year - years_exp - random.randint(2, 5) - k * 3
                    Education.objects.create(
                        candidate=profile,
                        school=random.choice(STEM_UNIVERSITIES),
                        degree=degree,
                        field_of_study=random.choice([
                            "Computer Science", "Physics", "Mathematics",
                            "Engineering", "Bioinformatics", "Chemistry",
                        ]),
                        start_year=start_year,
                        end_year=start_year + (5 if "PhD" in degree else 3),
                        description=(
                            f"Thesis: {random.choice(['Novel approaches to', 'Scalable methods for', 'Deep analysis of'])} "
                            f"{random.choice(chosen_skills[:3])}."
                        ),
                    )

                # Projects (1-3)
                for _ in range(random.randint(1, 3)):
                    Project.objects.create(
                        candidate=profile,
                        name=(
                            f"{random.choice(['Open', 'Distributed', 'Autonomous', 'Smart', 'Scalable'])} "
                            f"{random.choice(['Pipeline', 'Framework', 'Toolkit', 'Platform', 'Engine'])}"
                        ),
                        link=f"https://github.com/{user.first_name.lower()}/{fake.slug()}",
                        description=(
                            f"Built a {random.choice(['real-time', 'batch', 'streaming', 'distributed'])} system using "
                            f"{', '.join(random.sample(chosen_skills, min(3, len(chosen_skills))))}. "
                            f"Achieved {random.randint(80, 99)}% accuracy / {random.randint(10, 50)}ms p99 latency."
                        ),
                    )

                # Certifications (0-3; juniors get 0-1)
                n_certs = random.randint(0, 1) if archetype_idx == 2 else random.randint(1, 3)
                if n_certs:
                    for cert_name, cert_issuer in random.sample(STEM_CERTIFICATIONS, n_certs):
                        Certification.objects.create(
                            candidate=profile,
                            name=cert_name,
                            issuer=cert_issuer,
                            year=date.today().year - random.randint(0, 3),
                        )

                # Languages (1-3; always include English for international edge case variety)
                seen_langs: set[str] = set()
                for lang, prof in random.sample(LANGUAGES, random.randint(1, 3)):
                    if lang not in seen_langs:
                        CandidateLanguage.objects.create(
                            candidate=profile,
                            language=lang,
                            proficiency=prof,
                        )
                        seen_langs.add(lang)

            # Verification record — always created, even for incomplete profiles
            CandidateVerification.objects.get_or_create(
                candidate=user,
                defaults={
                    "overall_status":    v_status,
                    "education_status":  v_status,
                    "employment_status": v_status,
                },
            )

            candidates.append(user)

        self.stdout.write(f"  [candidates]   {len(candidates)} candidates created ({count} total, edge cases included).")
        return candidates

    # ── Admins ────────────────────────────────────────────────────────────────

    def _seed_admins(self, count=8):
        from apps.admins.models import AdminProfile
        users = []
        for i in range(count):
            user = self._make_user("admin", index=i)
            AdminProfile.objects.get_or_create(
                user=user,
                defaults={
                    "permission_level": "manager",
                    "department":       ADMIN_DEPARTMENTS[i % len(ADMIN_DEPARTMENTS)],
                    "can_manage_users":   True,
                    "can_manage_jobs":    True,
                    "can_send_emails":    True,
                    "can_view_analytics": True,
                    "can_manage_system":  False,
                },
            )
            users.append(user)
        self.stdout.write(f"  [admins]       {count} admin users created.")
        return users

    # ── Super Admins ──────────────────────────────────────────────────────────

    def _seed_super_admins(self, count=2):
        from apps.admins.models import AdminProfile
        users = []
        for i in range(count):
            user = self._make_user("super_admin", index=i + 100)
            user.is_staff = True
            user.is_superuser = True
            user.save(update_fields=["is_staff", "is_superuser"])
            AdminProfile.objects.get_or_create(
                user=user,
                defaults={
                    "permission_level":   "super",
                    "department":         "Platform Operations",
                    "can_manage_users":   True,
                    "can_manage_jobs":    True,
                    "can_send_emails":    True,
                    "can_view_analytics": True,
                    "can_manage_system":  True,
                },
            )
            users.append(user)
        self.stdout.write(f"  [super_admins] {count} super admin users created.")
        return users

    # ── Interviewers ──────────────────────────────────────────────────────────

    def _seed_interviewers(self, count=8):
        from apps.interviews.models import InterviewerProfile
        expertise_choices = ["technical", "behavioral", "cultural", "domain", "leadership", "general"]
        users = []
        for i in range(count):
            user = self._make_user("interviewer", index=i)
            specialisations = random.sample(STEM_SKILLS, random.randint(3, 5))
            InterviewerProfile.objects.get_or_create(
                user=user,
                defaults={
                    "department":              INTERVIEWER_DEPARTMENTS[i % len(INTERVIEWER_DEPARTMENTS)],
                    "expertise_areas":         random.sample(expertise_choices, random.randint(1, 3)),
                    "specialisations":         specialisations,
                    "years_of_experience":     random.randint(3, 20),
                    "max_interviews_per_week": random.randint(3, 8),
                    "is_available":            True,
                },
            )
            users.append(user)
        self.stdout.write(f"  [interviewers] {count} interviewers created.")
        return users

    # ── Board Members ─────────────────────────────────────────────────────────

    def _seed_board_members(self):
        from apps.analytics.models import BoardMemberProfile
        users = []
        for i, (board_role, title, org) in enumerate(BOARD_ROLES_DATA):
            user = self._make_user("board", index=i)
            BoardMemberProfile.objects.get_or_create(
                user=user,
                defaults={
                    "board_role":   board_role,
                    "organisation": org,
                    "title":        title,
                    "bio": (
                        f"{user.first_name} {user.last_name} is a senior leader at {org} "
                        f"with extensive experience in {random.choice(['technology investment', 'STEM governance', 'strategic advisory', 'executive leadership'])}."
                    ),
                    "receives_hiring_reports":    True,
                    "receives_financial_reports": True,
                    "receives_diversity_reports": random.choice([True, False]),
                    "receives_workforce_reports": random.choice([True, False]),
                    "joined_board_at":            self._random_past_date(1, 5),
                    "is_active":                  True,
                },
            )
            users.append(user)
        self.stdout.write(f"  [board]        {len(BOARD_ROLES_DATA)} board members created.")
        return users

    # ── Applications ──────────────────────────────────────────────────────────

    def _seed_applications(self, candidates, jobs, recruiters):
        from apps.applications.models import Application, ApplicationStageLog, RecruiterApproval

        recruiter_users = [r[0] for r in recruiters]
        stages  = ["applied", "screening", "background", "assessment",
                   "video_intro", "interview", "offer", "hired", "rejected"]
        weights = [20, 15, 10, 10, 8, 12, 8, 7, 10]

        used_pairs: set = set()
        applications = []

        for candidate_user in candidates:
            n_apps     = random.randint(2, 4)
            available  = [j for j in jobs if (candidate_user.id, j.id) not in used_pairs]
            job_sample = random.sample(available, min(n_apps, len(available)))

            for job in job_sample:
                used_pairs.add((candidate_user.id, job.id))
                stage = random.choices(stages, weights=weights, k=1)[0]

                if stage == "hired":
                    status = "accepted"
                elif stage == "rejected":
                    status = random.choice(["rejected", "withdrawn"])
                elif stage == "offer":
                    status = random.choice(["active", "active", "on_hold"])
                else:
                    status = random.choice(["active", "active", "active", "withdrawn"])

                match_score = round(random.uniform(0.45, 0.98), 4)
                at_interview = stage in ["interview", "offer", "hired"]
                interview_score = round(random.uniform(0.55, 0.98), 4) if at_interview else 0.0
                final_score     = round((match_score + interview_score) / 2, 4) if at_interview else match_score

                app = Application.objects.create(
                    candidate=candidate_user,
                    job=job,
                    stage=stage,
                    status=status,
                    match_score=match_score,
                    interview_score=interview_score,
                    final_score=final_score,
                    confidence=round(random.uniform(0.6, 1.0), 4),
                    is_cleared=stage in ["interview", "offer", "hired"],
                    cover_letter=(
                        f"I am excited to apply for the {job.title} role at {job.company_name}. "
                        f"With {random.randint(2, 12)} years of relevant experience, I am confident "
                        f"I can make a meaningful contribution to your team."
                    ),
                    resume_url=f"https://cdn.seed.sustain.dev/resumes/{candidate_user.id}.pdf",
                )

                # Stage transition log
                ApplicationStageLog.objects.create(
                    application=app,
                    from_stage="applied",
                    to_stage=stage,
                    notes=f"Pipeline progressed to {stage}.",
                )

                # Recruiter approval for screening+ non-withdrawn applications
                if stage not in ["applied"] and status != "withdrawn":
                    if stage == "rejected":
                        decision = "rejected"
                    elif stage in ["offer", "hired"]:
                        decision = "approved"
                    elif stage == "screening":
                        decision = random.choice(["pending", "pending", "shortlisted", "approved"])
                    else:
                        decision = random.choice(["pending", "approved", "shortlisted"])

                    RecruiterApproval.objects.get_or_create(
                        application=app,
                        defaults={
                            "recruiter": random.choice(recruiter_users),
                            "decision":  decision,
                            "notes":     f"Candidate reviewed for {job.title}.",
                            "decided_at": (
                                timezone.now() - timedelta(days=random.randint(1, 30))
                                if decision != "pending" else None
                            ),
                        },
                    )

                applications.append(app)

        self.stdout.write(f"  [applications] {len(applications)} applications across all pipeline stages.")
        return applications

    # ── Match Scores ──────────────────────────────────────────────────────────

    def _seed_match_scores(self, candidates, jobs):
        from apps.matching.models import JobMatchScore

        created = 0
        for candidate_user in candidates:
            job_sample = random.sample(jobs, min(random.randint(5, 10), len(jobs)))
            for job in job_sample:
                sim_score    = round(random.uniform(0.25, 0.98), 4)
                rerank_score = round(random.uniform(0.25, 0.98), 4)
                ranking      = round(0.4 * sim_score + 0.6 * rerank_score, 4)
                rec = (
                    "strong_match" if ranking > 0.74
                    else "match"   if ranking > 0.49
                    else "weak_match"
                )
                JobMatchScore.objects.get_or_create(
                    candidate=candidate_user,
                    job=job,
                    defaults={
                        "similarity_score": sim_score,
                        "rerank_score":     rerank_score,
                        "ranking_score":    ranking,
                        "confidence":       round(random.uniform(0.55, 1.0), 4),
                        "justification":    f"Candidate profile aligns with {job.title} requirements.",
                        "strengths": random.sample([
                            "strong technical background", "relevant domain experience",
                            "leadership track record", "communication skills", "research output",
                        ], 2),
                        "gaps": random.sample([
                            "limited cloud experience", "no PhD", "missing specific certification",
                            "below minimum years required",
                        ], random.randint(0, 2)),
                        "recommendation":  rec,
                        "model_version":   "v1",
                        "computed":        True,
                        "llm_reviewed":    random.choice([True, False]),
                        "computed_at":     timezone.now() - timedelta(days=random.randint(0, 30)),
                    },
                )
                created += 1

        self.stdout.write(f"  [match_scores] {created} match scores computed.")

    # ── Interview Processes ───────────────────────────────────────────────────

    def _seed_interview_processes(self, applications, interviewers):
        from apps.interviews.models import (
            InterviewProcess, QuestionBank, WrittenAssessment,
            LiveInterview, InterviewAvailabilitySlot, InterviewPanelist,
        )

        eligible = [
            a for a in applications
            if a.stage in ("interview", "offer", "hired") and a.status != "withdrawn"
        ]

        for app in eligible:
            completed = app.stage in ("offer", "hired")
            process, _ = InterviewProcess.objects.get_or_create(
                application=app,
                defaults={
                    "status":      "completed" if completed else "active",
                    "ai_score":    round(random.uniform(0.55, 0.98), 3),
                    "human_score": round(random.uniform(0.55, 0.98), 3),
                },
            )
            process.final_score = round(0.45 * process.ai_score + 0.55 * process.human_score, 3)
            process.save(update_fields=["final_score"])

            # Question bank (4-6 questions)
            selected = random.sample(INTERVIEW_QUESTIONS, random.randint(4, 6))
            for order, (q_text, q_type) in enumerate(selected, 1):
                QuestionBank.objects.create(
                    process=process,
                    question=q_text,
                    question_type=q_type,
                    ai_generated=True,
                    selected=True,
                    order=order,
                )

            # Written assessment (80 % of eligible candidates)
            if random.random() < 0.8:
                wa_status = "graded" if completed else random.choice(["in_progress", "submitted", "graded"])
                WrittenAssessment.objects.get_or_create(
                    process=process,
                    defaults={
                        "status":       wa_status,
                        "deadline":     timezone.now() + timedelta(days=7),
                        "submitted_at": (
                            timezone.now() - timedelta(days=random.randint(1, 5))
                            if wa_status in ("submitted", "graded") else None
                        ),
                        "ai_score":    round(random.uniform(0.6, 0.98), 3) if wa_status == "graded" else None,
                        "ai_feedback": {
                            "summary":   "Technically sound responses demonstrating relevant depth.",
                            "strengths": ["clarity", "depth", "practical examples"],
                            "areas_for_improvement": ["more concise answers"],
                        } if wa_status == "graded" else {},
                    },
                )

            # Live interview
            li_status   = "completed" if completed else "scheduled"
            scheduled_at = (
                timezone.now() - timedelta(days=random.randint(1, 14))
                if li_status == "completed"
                else timezone.now() + timedelta(days=random.randint(3, 21))
            )
            live = LiveInterview.objects.create(
                process=process,
                status=li_status,
                scheduled_at=scheduled_at,
                duration_min=random.choice([45, 60, 90]),
                meeting_link=f"https://meet.google.com/seed-{fake.lexify('???-????-???')}",
                ai_score=round(random.uniform(0.6, 0.98), 3) if li_status == "completed" else None,
                human_score=round(random.uniform(0.6, 0.98), 3) if li_status == "completed" else None,
                ai_notes="Strong problem-solving approach with clear articulation." if li_status == "completed" else "",
                human_notes="Excellent communication and cultural fit." if li_status == "completed" else "",
            )
            if live.ai_score and live.human_score:
                live.final_score = round(0.45 * live.ai_score + 0.55 * live.human_score, 3)
                live.save(update_fields=["final_score"])

            # 3 availability slots
            for slot_i in range(3):
                slot_start = scheduled_at + timedelta(hours=slot_i * 2)
                InterviewAvailabilitySlot.objects.create(
                    interview=live,
                    start_time=slot_start,
                    end_time=slot_start + timedelta(minutes=live.duration_min),
                    selected=(slot_i == 0),
                )

            # 1-2 panelists from the interviewers pool
            panelists = random.sample(interviewers, min(2, len(interviewers)))
            for interviewer_user in panelists:
                InterviewPanelist.objects.get_or_create(
                    interview=live,
                    user=interviewer_user,
                    defaults={"role": "interviewer"},
                )

        self.stdout.write(f"  [interviews]   {len(eligible)} interview processes created.")

    # ── Onboarding ────────────────────────────────────────────────────────────

    def _seed_onboarding(self, applications):
        from apps.onboarding.models import OnboardingProcess, OnboardingTask

        hired = [a for a in applications if a.stage == "hired"]

        for app in hired:
            ob_status = random.choice(["not_started", "in_progress", "completed"])
            process, _ = OnboardingProcess.objects.get_or_create(
                application=app,
                defaults={
                    "status":     ob_status,
                    "start_date": date.today() + timedelta(days=random.randint(14, 45)),
                    "notes":      "Onboarding initiated following successful offer acceptance.",
                },
            )

            task_set = random.sample(ONBOARDING_TASKS, random.randint(4, 7))
            for priority, (title, category) in enumerate(task_set, 1):
                if ob_status == "completed":
                    task_status = "completed"
                elif ob_status == "in_progress" and priority <= 2:
                    task_status = random.choice(["completed", "in_progress"])
                else:
                    task_status = "pending"

                OnboardingTask.objects.create(
                    process=process,
                    title=title,
                    priority=priority,
                    category=category,
                    status=task_status,
                    due_date=date.today() + timedelta(days=priority * 7),
                    completed_at=(
                        timezone.now() - timedelta(days=random.randint(1, 14))
                        if task_status == "completed" else None
                    ),
                )

        self.stdout.write(f"  [onboarding]   {len(hired)} onboarding processes created.")

    # ── Notifications ─────────────────────────────────────────────────────────

    def _seed_notifications(self, users, applications):
        from apps.notifications.models import Notification, NotificationPreference

        # Map role → relevant notification types
        role_notif_types = {
            "candidate":  ["new_job_match", "application_received", "interview_scheduled"],
            "recruiter":  ["new_application", "candidate_recommended", "recruiter_decision"],
            "admin":      ["system_notice", "account_created"],
            "super_admin": ["system_notice"],
        }

        created = 0
        for user in users:
            NotificationPreference.objects.get_or_create(
                user=user,
                defaults={
                    "email_enabled":  True,
                    "push_enabled":   random.choice([True, False]),
                    "in_app_enabled": True,
                },
            )

            notif_types = role_notif_types.get(user.role, ["system_notice"])
            for notif_type in random.sample(notif_types, min(2, len(notif_types))):
                Notification.objects.create(
                    recipient=user,
                    notification_type=notif_type,
                    title=notif_type.replace("_", " ").title(),
                    message=f"You have a new {notif_type.replace('_', ' ')} notification.",
                    priority=random.choice(["low", "normal", "high"]),
                    read=random.choice([True, False]),
                )
                created += 1

        self.stdout.write(f"  [notifications] {created} notifications created.")

    # ── Credentials JSON ──────────────────────────────────────────────────────

    def _write_credentials(self, output_path: Path) -> None:
        """
        Write a grouped credentials JSON file to output_path.

        Each entry contains email, password, supabase_uid, and optionally an
        access_token (long-lived HS256 JWT) if SUPABASE_JWT_SECRET is configured.
        Use the token as:  Authorization: Bearer <access_token>
        """
        from collections import defaultdict

        by_role: dict = defaultdict(list)
        for entry in self._creds:
            token = self._try_dev_jwt(entry["email"], entry["supabase_uid"], entry["role"])
            if token:
                entry["access_token"] = token
            by_role[entry["role"]].append(entry)

        output = {
            "note": (
                "Dev seed credentials — NEVER commit or use in production. "
                "Add seed_credentials.json to .gitignore."
            ),
            "seed_password": SEED_PASSWORD,
            "generated_at": timezone.now().isoformat(),
            "login_endpoint": "POST /api/v1/accounts/login/  {email, password}",
            "jwt_note": (
                "access_token is a 1-year HS256 dev token. "
                "Use as: Authorization: Bearer <access_token>. "
                "Only present when SUPABASE_JWT_SECRET is set in .env."
            ),
            "users": dict(by_role),
        }

        output_path.parent.mkdir(parents=True, exist_ok=True)
        with open(output_path, "w", encoding="utf-8") as fh:
            json.dump(output, fh, indent=2, ensure_ascii=False)

        total = len(self._creds)
        self.stdout.write(
            self.style.SUCCESS(f"\n[seed] Credentials ({total} users) → {output_path}")
        )

    def _try_dev_jwt(self, email: str, supabase_uid: str, role: str):
        """
        Generate a long-lived HS256 dev JWT signed with SUPABASE_JWT_SECRET.
        Returns None if the secret is not configured or PyJWT is not available.
        The token's `sub` matches the user's supabase_uid so SupabaseJWTAuthentication
        resolves the correct Django Account record on every request.
        """
        secret = getattr(settings, "SUPABASE_JWT_SECRET", None)
        if not secret:
            return None
        try:
            import jwt as pyjwt
            now = int(time.time())
            payload = {
                "aud":  "authenticated",
                "exp":  now + 365 * 24 * 3600,   # 1 year
                "iat":  now,
                "sub":  supabase_uid,
                "email": email,
                "role": "authenticated",
                "user_metadata": {"app_role": role},
            }
            token = pyjwt.encode(payload, secret, algorithm="HS256")
            # PyJWT ≥ 2.0 returns str; older versions return bytes
            return token if isinstance(token, str) else token.decode("utf-8")
        except Exception:
            return None
