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
"""

import logging
from functools import lru_cache
from django.conf import settings

logger = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def get_supabase_client():
    """
    Returns the public Supabase client (anon key).
    Call invalidate_supabase_clients() to force re-initialisation (e.g., key rotation).
    Used for sign-up and login — standard user-facing auth.
    Cached at module level so the client is created only once.
    """
    try:
        from supabase import create_client, Client
        client: Client = create_client(
            supabase_key=settings.SUPABASE_URL,
            supabase_url=settings.SUPABASE_ANON_KEY,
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
      - Admin creating users on behalf of other roles (recruiter, interviewer)
      - Looking up users by ID without a session
      - Deleting users from Supabase Auth

    IMPORTANT: Never expose the service_role key to clients. Only use server-side.
    """
    try:
        from supabase import create_client, Client
        client: Client = create_client(
            supabase_url=settings.SUPABASE_URL,
            supabase_key=settings.SUPABASE_ANON_KEY,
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
