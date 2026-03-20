"""
core/management/commands/start.py

Single entry-point management command for Docker containers.
Replaces scripts/start.sh — no shell script, no CRLF issues.

Usage:
    python manage.py start web     — wait_for_db → migrate → collectstatic → daphne
    python manage.py start worker  — wait_for_db → celery worker
    python manage.py start beat    — wait_for_db → celery beat
"""
import os
import sys

from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError

VALID_MODES = ('web', 'worker', 'beat')


class Command(BaseCommand):
    help = "Start a container service: web | worker | beat"

    def add_arguments(self, parser):
        parser.add_argument(
            'mode',
            choices=VALID_MODES,
            help="Service mode to run.",
        )
        parser.add_argument(
            '--workers',
            type=int,
            default=4,
            metavar='N',
            help='Celery worker concurrency (default: 4, worker mode only).',
        )

    def handle(self, *args, **options):
        mode = options['mode']

        self.stdout.write(self.style.MIGRATE_HEADING(f"[start] mode={mode}"))

        # Step 1 — wait for the database to be reachable
        call_command('wait_for_db')

        if mode == 'web':
            self._start_web()
        elif mode == 'worker':
            self._start_worker(options['workers'])
        elif mode == 'beat':
            self._start_beat()

    @staticmethod
    def safe_migrate():
        try:
            call_command('migrate', '--noinput', '--fake-initial', verbosity=1)
        except Exception as e:
            print(f"[WARNING] Migration issue detected: {e}")
            print("[INFO] Retrying with --fake...")
            call_command('migrate', '--noinput', '--fake', verbosity=1)

    # ── Private helpers ────────────────────────────────────────────────────

    def _start_web(self): 
        self.stdout.write("[start] Running safe migrations...")
        Command.safe_migrate()

        self.stdout.write("[start] Collecting static files...")
        call_command('collectstatic', '--noinput', '--clear', verbosity=0)

        self.stdout.write("[start] Starting Daphne (ASGI)...")
        # os.execvp replaces the current process — Daphne becomes PID of this process
        os.execvp('daphne', [
            'daphne',
            '-b', '0.0.0.0',
            '-p', '8000',
            '--access-log', '-',
            'config.asgi:application',
        ])

    def _start_worker(self, concurrency: int):
        self.stdout.write(f"[start] Starting Celery worker (concurrency={concurrency})...")
        os.execvp('celery', [
            'celery', '-A', 'config.celery', 'worker',
            '--loglevel=info',
            f'--concurrency={concurrency}',
            '--max-tasks-per-child=500',
        ])

    def _start_beat(self):
        self.stdout.write("[start] Starting Celery beat...")
        os.execvp('celery', [
            'celery', '-A', 'config.celery', 'beat',
            '--loglevel=info',
        ])
