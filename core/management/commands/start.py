"""
core/management/commands/start.py

Single entry-point management command for Docker containers.
Replaces scripts/start.sh — no shell script, no CRLF issues.

Usage:
    python manage.py start web     — wait_for_db → migrate → collectstatic → daphne (ASGI, production-like)
    python manage.py start dev     — wait_for_db → migrate → daphne + watchmedo auto-reload (dev, WebSocket-capable)
    python manage.py start worker  — wait_for_db → celery worker  (+ health endpoint on :8000)
    python manage.py start beat    — wait_for_db → celery beat    (+ health endpoint on :8000)

Why `dev` instead of `runserver`:
    Django's runserver is WSGI-only — WebSocket connections always return 404.
    `dev` mode runs Daphne (ASGI) wrapped in watchmedo so files auto-reload on save,
    giving the same DX as runserver with full WebSocket support.

Worker/Beat health endpoint:
    Cloud Run requires every service to listen on the configured port (default 8000).
    For worker and beat modes a minimal HTTP health server is started in a daemon
    thread before Celery is launched as a subprocess.  GET / → 200 OK {"status":"ok"}.
"""
import os
import sys
import subprocess
import threading
from http.server import HTTPServer, BaseHTTPRequestHandler

from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError

VALID_MODES = ('web', 'dev', 'worker', 'beat')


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
        elif mode == 'dev':
            self._start_dev()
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

    def _start_dev(self):
        """
        Development ASGI server: Daphne + watchmedo auto-reload.

        Runs migrations (skips collectstatic for speed), then starts Daphne wrapped
        in watchmedo so it restarts automatically when any .py file changes.
        This replaces `runserver` in dev — same DX, full WebSocket support.

        Falls back to plain Daphne (no auto-reload) if watchmedo is not in PATH.
        To get auto-reload, rebuild the image:  docker compose build web
        """
        import shutil

        self.stdout.write("[start] Running safe migrations...")
        Command.safe_migrate()

        daphne_cmd = [
            'daphne',
            '-b', '0.0.0.0',
            '-p', '8000',
            '--access-log', '-',
            'config.asgi:application',
        ]

        watchmedo_path = shutil.which('watchmedo')
        if watchmedo_path:
            self.stdout.write("[start] Starting Daphne with watchmedo auto-reload (dev)...")
            try:
                # watchmedo auto-restart wraps daphne: on any *.py change it sends SIGTERM
                # to daphne and re-executes it, giving the same experience as `runserver`.
                os.execvp(watchmedo_path, [
                    'watchmedo', 'auto-restart',
                    '--directory=.',
                    '--pattern=*.py',
                    '--recursive',
                    '--',
                    *daphne_cmd,
                ])
            except OSError as e:
                self.stderr.write(
                    f"[start] watchmedo found at {watchmedo_path} but failed to exec: {e}\n"
                    "[start] Falling back to Daphne without auto-reload."
                )
                os.execvp('daphne', daphne_cmd)
        else:
            self.stdout.write(
                "[start] watchmedo not found — starting Daphne without auto-reload.\n"
                "[start] Run `docker compose build web` to enable auto-reload."
            )
            os.execvp('daphne', daphne_cmd)

    def _start_worker(self, concurrency: int):
        self.stdout.write(f"[start] Starting Celery worker (concurrency={concurrency})...")
        _start_health_server()
        proc = subprocess.run([
            'celery', '-A', 'config.celery', 'worker',
            '--loglevel=info',
            f'--concurrency={concurrency}',
            '--max-tasks-per-child=500',
        ])
        sys.exit(proc.returncode)

    def _start_beat(self):
        self.stdout.write("[start] Starting Celery beat...")
        _start_health_server()
        proc = subprocess.run([
            'celery', '-A', 'config.celery', 'beat',
            '--loglevel=info',
        ])
        sys.exit(proc.returncode)


# ---------------------------------------------------------------------------
# Minimal HTTP health server for worker / beat Cloud Run services
# ---------------------------------------------------------------------------
class _HealthHandler(BaseHTTPRequestHandler):
    """Responds to any GET with 200 OK — satisfies Cloud Run health checks."""

    def do_GET(self):
        body = b'{"status":"ok"}'
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass  # suppress per-request access logs


def _start_health_server(port: int = 8000) -> None:
    """Start a daemon HTTP health server on *port* in a background thread."""
    server = HTTPServer(('0.0.0.0', port), _HealthHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
