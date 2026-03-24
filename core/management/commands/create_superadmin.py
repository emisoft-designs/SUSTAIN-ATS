# server/core/management/commands/create_superadmin.py

import os
from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model

Account = get_user_model()


class Command(BaseCommand):
    help = "Create or repair the superadmin account (safe to re-run)."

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

        existing = Account.objects.filter(email=email).first()

        if existing is not None:
            # Account exists — check whether it is already a fully-configured
            # superadmin with a usable password.  If it was auto-created by
            # SupabaseJWTAuthentication (unusable password, is_staff=False) or
            # a previous run failed partway through, we must repair it rather
            # than silently skip.
            needs_repair = (
                not existing.is_staff
                or not existing.is_superuser
                or not existing.has_usable_password()
                or existing.role != Account.Role.SUPER_ADMIN
            )

            if not needs_repair:
                self.stdout.write(
                    self.style.WARNING(
                        f"Superadmin '{email}' already exists and is correctly configured — skipping."
                    )
                )
                return

            # Repair the existing account.
            existing.is_staff = True
            existing.is_superuser = True
            existing.role = Account.Role.SUPER_ADMIN
            existing.first_name = existing.first_name or first_name
            existing.last_name = existing.last_name or last_name
            existing.set_password(password)
            existing.save(update_fields=[
                "is_staff", "is_superuser", "role",
                "first_name", "last_name", "password",
            ])
            self.stdout.write(
                self.style.SUCCESS(
                    f"Superadmin '{email}' repaired — staff/superuser flags set and password updated."
                )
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
