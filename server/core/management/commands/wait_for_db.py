"""
server/core/management/commands/wait_for_db.py

Polls the default database until the connection succeeds, then exits.
Called by the `start` management command before migrate and server startup
so every container (web, celery worker, celery beat) waits for Postgres.

Strategy — direct-first, pooler-fallback:
  1. Try the primary connection (DB_HOST) up to --retries-primary times (fast-fail).
  2. If all primary attempts fail, check for DB_FALLBACK_HOST/PORT/USER env vars.
  3. If a fallback is defined and differs from primary, patch settings.DATABASES['default']
     in-process (mutations persist for the entire running process — same dict reference)
     and retry up to --retries times on the fallback.
  4. Exit 1 if both phases fail.

This allows local Docker to try the Supabase direct connection first (avoids
pooler DNS issues and idle-timeout disconnects) and automatically switch to the
session-mode pooler if the direct hostname is unreachable (e.g. Docker bridge
networks that cannot route IPv6).

Usage:   python manage.py wait_for_db
Options: --retries          total fallback attempts  (default 15)
         --retries-primary  primary-only attempts    (default 5)
         --interval         seconds between retries  (default 3)
"""
import os
import time

from django.core.management.base import BaseCommand
from django.db import connections
from django.db.utils import OperationalError

# Written by _apply_fallback() so that start.sh can source it as a backup.
_OVERRIDE_FILE = "/tmp/db_override.env"

DEFAULT_RETRIES         = 15
DEFAULT_RETRIES_PRIMARY =  5
DEFAULT_INTERVAL        =  3


class Command(BaseCommand):
    help = "Wait for DB with automatic primary→fallback connection switching."

    def add_arguments(self, parser):
        parser.add_argument(
            '--retries',
            type=int,
            default=DEFAULT_RETRIES,
            metavar='N',
            help=f'Total fallback attempts before giving up (default: {DEFAULT_RETRIES}).',
        )
        parser.add_argument(
            '--retries-primary',
            type=int,
            default=DEFAULT_RETRIES_PRIMARY,
            metavar='N',
            help=f'Attempts on primary before trying fallback (default: {DEFAULT_RETRIES_PRIMARY}).',
        )
        parser.add_argument(
            '--interval',
            type=int,
            default=DEFAULT_INTERVAL,
            metavar='SECONDS',
            help=f'Seconds between each retry (default: {DEFAULT_INTERVAL}).',
        )

    def handle(self, *args, **options):
        retries         = options['retries']
        retries_primary = options['retries_primary']
        interval        = options['interval']

        primary_host = connections['default'].settings_dict.get('HOST', '')
        self.stdout.write(f"[DB] Primary host: {primary_host}")

        # ── Phase 1: try primary ─────────────────────────────────────────────
        if self._try_connect(retries_primary, interval, label="primary"):
            return

        # ── Phase 2: switch to fallback ──────────────────────────────────────
        fallback_host = os.environ.get('DB_FALLBACK_HOST', '').strip()
        fallback_port = os.environ.get('DB_FALLBACK_PORT', '6543').strip()
        fallback_user = os.environ.get('DB_FALLBACK_USER', '').strip()

        if not fallback_host:
            self.stderr.write(self.style.ERROR(
                "[DB] Primary failed and no DB_FALLBACK_HOST defined. Giving up."
            ))
            raise SystemExit(1)

        if fallback_host == primary_host:
            self.stderr.write(self.style.ERROR(
                "[DB] Fallback host is the same as primary. Giving up."
            ))
            raise SystemExit(1)

        self.stdout.write(self.style.WARNING(
            f"[DB] Switching to fallback: {fallback_host}:{fallback_port}"
        ))

        # Patch the live settings dict — connections['default'].settings_dict
        # IS settings.DATABASES['default'] (same object), so this persists for
        # the entire process and all subsequent Django DB usage will use the
        # fallback without any further action.
        from django.conf import settings
        settings.DATABASES['default']['HOST'] = fallback_host
        settings.DATABASES['default']['PORT'] = fallback_port
        if fallback_user:
            settings.DATABASES['default']['USER'] = fallback_user

        # Close any cached connection so the next ensure_connection() picks up
        # the patched settings.
        connections['default'].close()

        if self._try_connect(retries, interval, label="fallback"):
            self._apply_fallback(fallback_host, fallback_port, fallback_user)
            return

        self.stderr.write(self.style.ERROR(
            "[DB] Could not connect to primary or fallback. Giving up."
        ))
        raise SystemExit(1)

    # ── helpers ──────────────────────────────────────────────────────────────

    def _apply_fallback(self, host: str, port: str, user: str) -> None:
        """
        Persist the fallback DB coordinates so that every subsequent process
        in this container uses the pooler instead of the unreachable direct host.

        Two complementary mechanisms:
          1. os.environ — picked up by os.execvp() when start.py hands off to
             daphne/celery (execvp replaces the process but inherits the env).
          2. /tmp/db_override.env — sourced by start.sh before exec in case the
             entrypoint is the shell script rather than the Django management command.
        """
        os.environ["DB_HOST"] = host
        os.environ["DB_PORT"] = port
        if user:
            os.environ["DB_USER"] = user

        try:
            with open(_OVERRIDE_FILE, "w") as f:
                f.write(f"export DB_HOST={host}\n")
                f.write(f"export DB_PORT={port}\n")
                if user:
                    f.write(f"export DB_USER={user}\n")
        except OSError as exc:
            self.stdout.write(
                self.style.WARNING(f"[DB] Could not write {_OVERRIDE_FILE}: {exc}")
            )

        self.stdout.write(
            f"[DB] Fallback env set: DB_HOST={host} DB_PORT={port}"
        )

    def _try_connect(self, retries: int, interval: int, label: str = "") -> bool:
        """
        Attempt `retries` connections on the current settings, sleeping
        `interval` seconds between each.  Returns True on success.
        """
        db_conn = connections['default']
        prefix  = f"[DB/{label}]" if label else "[DB]"

        for attempt in range(1, retries + 1):
            try:
                db_conn.ensure_connection()
                host = db_conn.settings_dict.get('HOST', '?')
                self.stdout.write(self.style.SUCCESS(
                    f"{prefix} Ready — connected on attempt {attempt} ({host})."
                ))
                return True
            except OperationalError as exc:
                db_conn.close()
                if attempt == retries:
                    self.stdout.write(self.style.WARNING(
                        f"{prefix} All {retries} attempt(s) failed. Last error: {exc}"
                    ))
                    return False
                self.stdout.write(self.style.WARNING(
                    f"{prefix} Attempt {attempt}/{retries} failed — "
                    f"retrying in {interval}s... ({exc})"
                ))
                time.sleep(interval)

        return False
