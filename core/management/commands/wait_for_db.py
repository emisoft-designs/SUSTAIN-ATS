"""
server/core/management/commands/wait_for_db.py

Polls the default database until the connection succeeds, then exits.
Called by scripts/start.sh before migrate and server startup so every
container (web, celery worker, celery beat) waits for Postgres to be ready.

Usage:   python manage.py wait_for_db
Options: --retries  (default 15)
         --interval (default 3 seconds)
"""
import time

from django.core.management.base import BaseCommand
from django.db import connections
from django.db.utils import OperationalError

DEFAULT_RETRIES  = 15
DEFAULT_INTERVAL = 3


class Command(BaseCommand):
    help = "Wait until the default database is reachable."

    def add_arguments(self, parser):
        parser.add_argument(
            '--retries',
            type=int,
            default=DEFAULT_RETRIES,
            metavar='N',
            help=f'Connection attempts before giving up (default: {DEFAULT_RETRIES}).',
        )
        parser.add_argument(
            '--interval',
            type=int,
            default=DEFAULT_INTERVAL,
            metavar='SECONDS',
            help=f'Seconds between each retry (default: {DEFAULT_INTERVAL}).',
        )

    def handle(self, *args, **options):
        retries  = options['retries']
        interval = options['interval']
        db_conn  = connections['default']

        for attempt in range(1, retries + 1):
            try:
                db_conn.ensure_connection()
                self.stdout.write(self.style.SUCCESS(
                    f"[DB] Ready — connected on attempt {attempt}."
                ))
                return
            except OperationalError as exc:
                db_conn.close()
                if attempt == retries:
                    self.stderr.write(self.style.ERROR(
                        f"[DB] Could not connect after {retries} attempts. Last error: {exc}"
                    ))
                    raise SystemExit(1)
                self.stdout.write(self.style.WARNING(
                    f"[DB] Attempt {attempt}/{retries} failed — retrying in {interval}s... ({exc})"
                ))
                time.sleep(interval)
