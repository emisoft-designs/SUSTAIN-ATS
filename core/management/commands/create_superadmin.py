# server/core/management/commands/create_superadmin.py

import os
from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model

Account = get_user_model()


class Command(BaseCommand):
    help = "Create the initial superadmin account idempotently (safe to re-run)."

    def handle(self, *args, **options):
        email = os.environ.get("ADMIN_EMAIL", "").strip()
        password = os.environ.get("ADMIN_PASSWORD", "").strip()
        first_name = os.environ.get("ADMIN_FIRSTNAME", "Admin").strip()
        last_name = os.environ.get("ADMIN_LASTNAME", "").strip()

        if not email or not password:
            self.stderr.write(
                self.style.ERROR(
                    "ADMIN_EMAIL and ADMIN_PASSWORD env vars must be set."
                )
            )
            return

        if Account.objects.filter(email=email).exists():
            self.stdout.write(
                self.style.WARNING(f"Superadmin '{email}' already exists — skipping.")
            )
            return

        Account.objects.create_superuser(
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
        )
        self.stdout.write(
            self.style.SUCCESS(f"Superadmin '{email}' created successfully.")
        )
