"""
server/core/management/commands/runserver.py

Overrides the default runserver command to wait for the database to become
reachable before starting the server. Useful when the remote Supabase DB
has a transient DNS or network hiccup at startup time.

Usage:   uv run python manage.py runserver [same args as usual]
Options: --db-wait-retries  (default 10)
         --db-wait-interval (default 3 seconds)
"""
import time
import logging

from django.core.management.commands.runserver import Command as RunserverCommand
from django.db import connections
from django.db.utils import OperationalError

logger = logging.getLogger('core')

DEFAULT_RETRIES  = 10
DEFAULT_INTERVAL = 3  # seconds


class Command(RunserverCommand):
    help = "Start the development server, waiting for the database first."

    def add_arguments(self, parser):
        super().add_arguments(parser)
        parser.add_argument(
            '--db-wait-retries',
            type=int,
            default=DEFAULT_RETRIES,
            metavar='N',
            help=f'Number of DB connection attempts before giving up (default: {DEFAULT_RETRIES}).',
        )
        parser.add_argument(
            '--db-wait-interval',
            type=int,
            default=DEFAULT_INTERVAL,
            metavar='SECONDS',
            help=f'Seconds between each retry (default: {DEFAULT_INTERVAL}).',
        )

    def handle(self, *args, **options):
        retries  = options['db_wait_retries']
        interval = options['db_wait_interval']

        self._wait_for_db(retries, interval)
        super().handle(*args, **options)

    def _wait_for_db(self, retries: int, interval: int) -> None:
        db_conn = connections['default']
        for attempt in range(1, retries + 1):
            try:
                db_conn.ensure_connection()
                self.stdout.write(self.style.SUCCESS(
                    f"[DB] Connection established on attempt {attempt}."
                ))
                return
            except OperationalError as exc:
                if attempt == retries:
                    self.stderr.write(self.style.ERROR(
                        f"[DB] Could not connect after {retries} attempts. "
                        f"Last error: {exc}"
                    ))
                    raise
                self.stdout.write(self.style.WARNING(
                    f"[DB] Attempt {attempt}/{retries} failed — "
                    f"retrying in {interval}s... ({exc})"
                ))
                # Close the broken connection so Django gets a fresh socket next try.
                db_conn.close()
                time.sleep(interval)
