"""
server/core/management/commands/start.py

Single entry-point management command for Docker containers.

Usage:
    python manage.py start web     — wait_for_db → migrate → collectstatic → daphne (ASGI)
    python manage.py start dev     — wait_for_db → migrate → daphne + watchmedo auto-reload
    python manage.py start worker  — preload_models → celery worker  (+ health endpoint :8000)
    python manage.py start beat    — celery beat    (+ health endpoint :8000)

Environment variables:
    SKIP_STARTUP_COMMANDS=true
        Skip migrate / collectstatic / create_superadmin in `web` mode.
        Set this in Cloud Run production deployments — the CI pipeline runs
        dedicated Cloud Run Jobs for these steps before the service starts,
        so repeating them on every container startup only adds cold-start
        latency and risks race conditions during rolling deployments.
        Default: false (runs all steps — good for local Docker Compose dev).

Why `dev` instead of `runserver`:
    Django's runserver is WSGI-only — WebSocket connections always return 404.
    `dev` mode runs Daphne (ASGI) wrapped in watchmedo so files auto-reload on save,
    giving the same DX as runserver with full WebSocket support.

Worker/Beat health endpoint:
    Cloud Run requires every service to respond on the configured port (default 8000).
    A minimal HTTP health server is started in a daemon thread before Celery so
    Cloud Run health checks succeed.  GET / → 200 OK  {"status":"ok"}.
"""
import os
import sys
import subprocess
import threading
from http.server import HTTPServer, BaseHTTPRequestHandler

from django.core.management import call_command
from django.core.management.base import BaseCommand

VALID_MODES = ('web', 'dev', 'worker', 'beat')

def _skip_startup() -> bool:
    """Return True when SKIP_STARTUP_COMMANDS=true is set in the environment."""
    return os.getenv("SKIP_STARTUP_COMMANDS", "false").lower() in ("true", "1", "yes")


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
        self.stdout.write("[start] Waiting for DB to be reachable...")
        call_command('wait_for_db')

        if _skip_startup():
            # Cloud Run production: CI already ran migrate / collectstatic / create_superadmin
            # via dedicated Cloud Run Jobs before this service was deployed.  Running them
            # again on every cold-start adds latency and risks race conditions during
            # rolling deployments.  Set SKIP_STARTUP_COMMANDS=true in the deploy step.
            self.stdout.write(
                "[start] SKIP_STARTUP_COMMANDS=true — skipping migrate / collectstatic / create_superadmin."
            )
        else:
            self.stdout.write("[start] Running safe migrations...")
            Command.safe_migrate()

            self.stdout.write("[start] Creating superadmin (if needed)...")
            call_command('create_superadmin')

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

        Waits for DB, runs migrations (skips collectstatic for speed), then starts
        Daphne wrapped in watchmedo so it restarts automatically when any .py file
        changes.  This replaces `runserver` in dev — same DX, full WebSocket support.

        Falls back to plain Daphne (no auto-reload) if watchmedo is not in PATH.
        To get auto-reload, rebuild the image:  docker compose build web
        """
        import shutil

        self.stdout.write("[start] Waiting for DB to be reachable...")
        call_command('wait_for_db')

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
        # Start the health server FIRST so Cloud Run's startup health check passes
        # immediately.  Model preloading can take 30–90 s on a cold start; if the
        # health server only starts after preloading finishes, Cloud Run times out
        # waiting for port 8000 and kills the revision.
        _start_health_server()

        self.stdout.write("[start] Preloading ML models...")
        call_command('preload_models')

        self.stdout.write(f"[start] Starting Celery worker (concurrency={concurrency})...")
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
            '--schedule', '/tmp/celerybeat-schedule',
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
