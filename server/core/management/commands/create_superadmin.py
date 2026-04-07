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

            if needs_repair:
                existing.is_staff = True
                existing.is_superuser = True
                existing.is_verified = True
                existing.role = Account.Role.SUPER_ADMIN
                existing.first_name = existing.first_name or first_name
                existing.last_name = existing.last_name or last_name
                existing.set_password(password)
                existing.save(update_fields=[
                    "is_staff", "is_superuser", "is_verified", "role",
                    "first_name", "last_name", "password",
                ])
                self._sync_supabase_password(existing, password)
                self.stdout.write(
                    self.style.SUCCESS(
                        f"Superadmin '{email}' repaired — staff/superuser flags set and password updated."
                    )
                )
            else:
                # Django account is correct but the Supabase password may have
                # been set to a random value (e.g. if the post_save signal ran
                # without _pending_plain_password).  Always sync it.
                self._sync_supabase_password(existing, password)
                self.stdout.write(
                    self.style.WARNING(
                        f"Superadmin '{email}' already exists and is correctly configured — Supabase password synced."
                    )
                )
            return

        # Create fresh superadmin.
        # - is_verified=True  → signals use the admin path (no confirmation email,
        #                        immediately sign-in-able via Supabase Auth).
        # - _pending_plain_password → picked up by the post_save signal so the
        #                             correct password is forwarded to Supabase
        #                             instead of a random one.
        user = Account(
            email=email,
            first_name=first_name,
            last_name=last_name,
            is_staff=True,
            is_superuser=True,
            is_verified=True,
            role=Account.Role.SUPER_ADMIN,
        )
        user._pending_plain_password = password
        user.set_password(password)
        user.save()
        self.stdout.write(
            self.style.SUCCESS(f"Superadmin '{email}' created successfully.")
        )

    def _sync_supabase_password(self, user, password: str) -> None:
        """Update the Supabase Auth password to match ADMIN_PASSWORD."""
        if not user.supabase_uid:
            self.stdout.write(
                self.style.WARNING("  Supabase password sync skipped — no supabase_uid on account.")
            )
            return
        try:
            from apps.users.supabase_client import get_supabase_admin_client
            admin_client = get_supabase_admin_client()
            admin_client.auth.admin.update_user_by_id(
                str(user.supabase_uid),
                {"password": password},
            )
            self.stdout.write(self.style.SUCCESS("  Supabase password synced."))
        except Exception as exc:
            self.stdout.write(
                self.style.WARNING(f"  Supabase password sync failed: {exc}")
            )
