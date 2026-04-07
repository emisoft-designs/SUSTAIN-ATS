# =============================================================================
# server/apps/users/supabase_client.py
# Singleton Supabase client — import this wherever you need Supabase Auth
# =============================================================================
"""
pip install supabase PyJWT

Supabase Python SDK wraps the REST API. We use it for:
  - sign_up, sign_in_with_password, sign_out, refresh_session
  - admin operations (create/delete users with service_role key)

We do NOT use it for database access — Django ORM + psycopg2 handles that
directly via the DATABASE_URL connection string to Supabase Postgres.

Clients
───────
get_supabase_client()        — anon key; used for public auth operations
                               (sign_up, sign_in, send password reset email)
get_supabase_admin_client()  — service_role key; used for privileged operations
                               (create/delete/update users bypassing RLS)

Both are singletons (lru_cache).  Call invalidate_supabase_clients() to force
re-initialisation after key rotation or network recovery.
"""

import logging
from functools import lru_cache
from django.conf import settings

logger = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def get_supabase_client():
    """
    Returns the public Supabase client (anon key).
    Used for sign-up, login, sending password reset emails, and verifying OTPs.
    Cached at module level so the client is created only once.
    """
    try:
        from supabase import create_client, Client
        client: Client = create_client(
            supabase_url=settings.SUPABASE_URL,
            supabase_key=settings.SUPABASE_ANON_KEY,
        )
        logger.debug("supabase_client_initialized")
        return client
    except Exception as exc:
        logger.critical("supabase_client_init_failed", extra={"error": str(exc)})
        raise


@lru_cache(maxsize=1)
def get_supabase_admin_client():
    """
    Returns the privileged Supabase admin client (service_role key).
    Used for:
      - Creating/deleting users server-side (bypasses email confirmation)
      - Updating user passwords server-side (password reset confirmation)
      - Looking up users by ID without a session

    IMPORTANT: Never expose the service_role key to clients. Only use server-side.
    Requires SUPABASE_SERVICE_ROLE_KEY in settings/environment.
    """
    try:
        from supabase import create_client, Client
        service_role_key = settings.SUPABASE_SERVICE_ROLE_KEY
        if not service_role_key:
            raise ValueError(
                "SUPABASE_SERVICE_ROLE_KEY is not set. "
                "Add it to your .env file (Project Settings → API → service_role key)."
            )
        client: Client = create_client(
            supabase_url=settings.SUPABASE_URL,
            supabase_key=service_role_key,
        )
        logger.debug("supabase_admin_client_initialized")
        return client
    except Exception as exc:
        logger.critical("supabase_admin_client_init_failed", extra={"error": str(exc)})
        raise


def invalidate_supabase_clients() -> None:
    """Clear cached clients — call after key rotation or connectivity recovery."""
    get_supabase_client.cache_clear()
    get_supabase_admin_client.cache_clear()
    logger.info("supabase_clients_cache_cleared")
