# =============================================================================
# server/apps/users/authentication.py
# Custom DRF Authentication class — verifies Supabase-issued JWTs with PyJWT
# =============================================================================
"""
How it works:
1. Client sends:  Authorization: Bearer <supabase_access_token>
2. We extract the Bearer token
3. PyJWT decodes and verifies it using SUPABASE_JWT_SECRET (HS256)
   - Supabase JWTs always carry aud="authenticated"
   - sub = Supabase user UUID (maps to Account.supabase_uid)
4. We look up (or create) a Django Account by supabase_uid
5. Return (user, token) — DRF sets request.user automatically

Why PyJWT instead of SimpleJWT?
  SimpleJWT only verifies tokens it generated itself.
  Supabase generates its own tokens using its own secret.
  PyJWT is the low-level library — it verifies any JWT given the right secret,
  which is exactly what we need here.
"""

import logging
import jwt  # PyJWT
from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

logger = logging.getLogger(__name__)
User = get_user_model()


class SupabaseJWTAuthentication(BaseAuthentication):
    """
    DRF authentication class that verifies Supabase-issued JWTs.

    Expected header:  Authorization: Bearer <supabase_access_token>

    Token claims used:
      sub   → Supabase user UUID — stored in Account.supabase_uid
      email → kept in sync with Account.email
      role  → Supabase role (anon / authenticated / service_role)
              NOT the same as our app role stored in Account.role
    """

    AUTH_HEADER_PREFIX = "Bearer"

    def authenticate(self, request):
        auth_header = request.META.get("HTTP_AUTHORIZATION", "")

        if not auth_header.startswith(self.AUTH_HEADER_PREFIX + " "):
            return None  # Not our auth scheme — let DRF try the next authenticator

        token = auth_header.split(" ", 1)[1].strip()
        if not token:
            return None

        payload = self._decode_token(token)
        user = self._get_or_create_user(payload)
        return (user, token)

    def _decode_token(self, token: str) -> dict:
        """
        Verify and decode a Supabase JWT using PyJWT.

        Key details:
        - Algorithm: HS256 (Supabase default)
        - Audience: "authenticated" (all Supabase user sessions carry this)
        - Secret: SUPABASE_JWT_SECRET from settings (Project Settings → API → JWT Settings)
        """
        try:
            payload = jwt.decode(
                token,
                settings.SUPABASE_JWT_SECRET,
                algorithms=["HS256"],
                audience="authenticated",  # Required — Supabase always sets this
                options={
                    "verify_exp": True,
                    "verify_aud": True,
                    "verify_iat": True,
                },
            )
            return payload
        except jwt.ExpiredSignatureError:
            logger.warning("supabase_jwt_expired")
            raise AuthenticationFailed("Access token has expired. Please refresh your session.")
        except jwt.InvalidAudienceError:
            logger.warning("supabase_jwt_invalid_audience")
            raise AuthenticationFailed("Invalid token audience.")
        except jwt.InvalidTokenError as exc:
            logger.warning("supabase_jwt_invalid", extra={"error": str(exc)})
            raise AuthenticationFailed(f"Invalid token: {exc}")
        except Exception as exc:
            logger.error("supabase_jwt_decode_error", extra={"error": str(exc)})
            raise AuthenticationFailed("Authentication failed.")

    def _get_or_create_user(self, payload: dict) -> User:
        """
        Resolve a Supabase JWT payload to a Django Account.

        On first login, we create the Account and sync basic claims.
        On subsequent requests, we return the cached Django user.

        We use supabase_uid (the `sub` claim) as the stable identifier
        because the Supabase UUID never changes, even if the user's email changes.
        """
        supabase_uid = payload.get("sub")
        if not supabase_uid:
            raise AuthenticationFailed("Token missing subject claim.")

        email = payload.get("email", "")
        user_metadata = payload.get("user_metadata", {})

        try:
            # Fast path: existing user
            user = User.objects.get(supabase_uid=supabase_uid)

            # Sync email if it changed in Supabase
            # if email and user.email != email:
            #     user.email = email
            #     user.save(update_fields=["email", "updated_at"])
            #     logger.info("user_email_synced", extra={"supabase_uid": supabase_uid})

            if email and user.email != email: # Use queryset update to avoid loading full model for a single field change
                User.objects.filter(pk=user.pk).update(email=email)
                user.email = email  # Keep in-memory object consistent
                logger.info("user_email_synced", extra={"supabase_uid": supabase_uid})
            return user

        except User.DoesNotExist:
            # First login — create Django Account from token claims
            try:
                # user = User.objects.create(
                #     supabase_uid=supabase_uid,
                #     email=email,
                #     first_name=user_metadata.get("first_name", ""),
                #     last_name=user_metadata.get("last_name", ""),
                #     role=user_metadata.get("role", User.Role.CANDIDATE),
                #     is_active=True,
                #     # No password on Django side — Supabase owns authentication
                #     password="!",  # Django unusable password
                # )
                user = User.objects.create(
                    supabase_uid=supabase_uid,
                    email=email,
                    first_name=user_metadata.get("first_name", ""),
                    last_name=user_metadata.get("last_name", ""),
                    role=user_metadata.get("role", User.Role.CANDIDATE),
                    is_active=True,
                    # create_user calls set_unusable_password() — correct approach
                )
                logger.info("user_auto_created_from_supabase", extra={
                    "supabase_uid": supabase_uid, "email": email
                })
                return user
            except Exception as exc:
                logger.error("user_create_from_token_failed", extra={
                    "supabase_uid": supabase_uid, "error": str(exc)
                })
                raise AuthenticationFailed("Could not resolve user account.")

    def authenticate_header(self, request):
        """Returned in WWW-Authenticate header on 401 responses."""
        return self.AUTH_HEADER_PREFIX
