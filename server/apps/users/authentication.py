# =============================================================================
# server/apps/users/authentication.py
# Verifies Supabase JWTs from either Authorization header OR httpOnly cookie
# =============================================================================
"""
How Supabase JWT verification works:
  - Supabase signs tokens with RS256 (asymmetric) by default.
  - The public keys are published at:
      https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json
  - PyJWKClient fetches that URL, finds the matching key by kid (key ID
    in the token header), and verifies the signature — no manual key copying.
  - The JWKS response is cached in memory (PyJWKClient handles this) so
    only the first request per process hits the network.
  - If Supabase rotates keys, the client automatically re-fetches on the
    next unknown kid.

  HS256 fallback: some older Supabase projects use HS256. We auto-detect
  from the token header and fall back to SUPABASE_JWT_SECRET if needed.

Token resolution order (both paths supported):
  1. Authorization: Bearer <token>  header  -- Postman, mobile, curl
  2. access_token httpOnly cookie           -- browser (set by LoginView)
  Header always wins when both are present.

Required settings:
  SUPABASE_URL        = "https://<project-ref>.supabase.co"
  SUPABASE_JWT_SECRET = "<jwt-secret>"   # only needed for HS256 fallback

No new settings needed for RS256 -- the JWKS URL is derived from SUPABASE_URL.
"""

import logging
import jwt
from jwt import PyJWKClient
from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed

logger = logging.getLogger(__name__)
User = get_user_model()

ACCESS_COOKIE = getattr(settings, "ACCESS_TOKEN_COOKIE", "access_token")


def _get_jwks_client() -> PyJWKClient:
    """
    Return a module-level cached PyJWKClient for the Supabase JWKS endpoint.

    PyJWKClient internally caches the fetched keys so subsequent calls within
    the same process do not re-hit the network unless a new kid is encountered.
    We cache the client itself at module level so the object is reused across
    requests without creating a new HTTP session each time.
    """
    if not hasattr(_get_jwks_client, "_client"):
        supabase_url = settings.SUPABASE_URL.rstrip("/")
        jwks_url = f"{supabase_url}/auth/v1/.well-known/jwks.json"
        _get_jwks_client._client = PyJWKClient(
            jwks_url,
            cache_keys=True,   # cache keys in memory after first fetch
            lifespan=3600,     # re-fetch after 1 hour (handles key rotation)
        )
        logger.debug("jwks_client_initialized", extra={"jwks_url": jwks_url})
    return _get_jwks_client._client


class SupabaseJWTAuthentication(BaseAuthentication):
    """
    DRF authentication backend supporting both RS256 (default) and HS256.

    Accepts Supabase JWTs from:
      - Authorization: Bearer <token>  (Postman, mobile, curl)
      - access_token httpOnly cookie   (browser clients after login)
    """

    AUTH_HEADER_PREFIX = "Bearer"

    def authenticate(self, request):
        token = self._extract_token(request)
        if not token:
            return None  # No credentials -- let DRF try the next authenticator

        payload = self._decode_token(token)
        if payload is None:
            return None  # Expired token -- treat as unauthenticated (not unauthorized)

        user = self._get_or_create_user(payload)
        return (user, token)

    # -- Token extraction ------------------------------------------------------

    def _extract_token(self, request) -> str:
        """
        Try Authorization header first, then cookie.
        Returns empty string if neither is present.
        """
        auth_header = request.META.get("HTTP_AUTHORIZATION", "")
        if auth_header.startswith(self.AUTH_HEADER_PREFIX + " "):
            token = auth_header.split(" ", 1)[1].strip()
            if token:
                return token

        # Cookie fallback -- browser path
        return request.COOKIES.get(ACCESS_COOKIE, "")

    # -- Token decoding --------------------------------------------------------

    def _decode_token(self, token: str) -> dict:
        """
        Verify and decode a Supabase JWT.

        Algorithm is read from the token header (no trust -- just routing):
          RS256 -> PyJWKClient fetches public key from Supabase JWKS endpoint
          HS256 -> falls back to SUPABASE_JWT_SECRET (older Supabase projects)
        """
        try:
            unverified_header = jwt.get_unverified_header(token)

            alg = unverified_header.get("alg")

            if alg in ("RS256", "ES256"):
                signing_key = self._get_rs256_key(token)
                payload = jwt.decode(
                    token,
                    signing_key,
                    algorithms=["ES256", "RS256"],
                    audience="authenticated",
                    options={
                        "verify_exp": True,
                        "verify_aud": True,
                        "verify_iat": True,
                    },
                )
            elif alg == "HS256":
                # HS256 fallback
                signing_key = settings.SUPABASE_JWT_SECRET

                payload = jwt.decode(
                    token,
                    signing_key,
                    algorithms=["HS256"],
                    audience="authenticated",
                    options={
                        "verify_exp": True,
                        "verify_aud": True,
                        "verify_iat": True,
                    },
                )
            else:
                raise AuthenticationFailed(f"Unsupported JWT alg: {alg}")
            
            return payload

        except jwt.ExpiredSignatureError:
            # Return None (unauthenticated) rather than raising AuthenticationFailed.
            # Raising here causes DRF to return 401 *before* the view runs,
            # which breaks public endpoints like /login/ and /refresh/ that have
            # AllowAny permissions — the user's expired cookie prevents them from
            # re-authenticating at all.  Returning None lets the request proceed
            # as anonymous; protected endpoints still get 401 via IsAuthenticated.
            logger.warning("supabase_jwt_expired")
            return None
        except jwt.InvalidAudienceError:
            logger.warning("supabase_jwt_invalid_audience")
            raise AuthenticationFailed("Invalid token audience.")
        except AuthenticationFailed:
            raise  # Re-raise our own errors unchanged
        except jwt.InvalidTokenError as exc:
            logger.warning("supabase_jwt_invalid", extra={"error": str(exc)})
            raise AuthenticationFailed(f"Invalid token: {exc}")
        except Exception as exc:
            logger.error("supabase_jwt_decode_error", extra={"error": str(exc)})
            raise AuthenticationFailed("Authentication failed.")

    def _get_rs256_key(self, token: str):
        """
        Fetch the matching RS256 public key from the Supabase JWKS endpoint.
        PyJWKClient matches by kid (key ID) from the token header, so key
        rotation is handled automatically without any config changes.
        """
        try:
            client = _get_jwks_client()
            return client.get_signing_key_from_jwt(token).key
        except Exception as exc:
            logger.error("jwks_key_fetch_failed", extra={"error": str(exc)})
            raise AuthenticationFailed(
                "Could not fetch JWT signing key. "
                "Check SUPABASE_URL in settings and verify network access."
            )

    # -- User resolution -------------------------------------------------------

    # Fields actually needed by the rest of the stack after authentication.
    # Fetching the full row on every request wastes I/O; only() keeps it lean.
    _USER_FIELDS = [
        "id", "supabase_uid", "email", "first_name", "last_name",
        "role", "is_active", "is_staff", "is_superuser", "is_verified",
        "is_pending_deletion", "password",
    ]

    def _get_or_create_user(self, payload: dict) -> User:
        """
        Resolve JWT payload to a Django Account, creating on first login.

        Per-request cache: stores (supabase_uid, user) on the request object
        so multiple permission checks in a single request don't all hit the DB.
        """
        supabase_uid = payload.get("sub")
        if not supabase_uid:
            raise AuthenticationFailed("Token missing subject claim.")

        # Per-request cache — avoids repeated DB hits within the same request
        # (e.g. multiple DRF permission checks all calling authenticate).
        cached = getattr(self, "_request_user_cache", None)
        if cached and cached[0] == supabase_uid:
            return cached[1]

        email         = payload.get("email", "")
        user_metadata = payload.get("user_metadata", {})

        try:
            user = User.objects.only(*self._USER_FIELDS).get(supabase_uid=supabase_uid)

            # Sync email if it changed in Supabase (rare — only on email updates)
            if email and user.email != email:
                User.objects.filter(pk=user.pk).update(email=email)
                user.email = email
                logger.info("user_email_synced", extra={"supabase_uid": supabase_uid})

            self._request_user_cache = (supabase_uid, user)
            return user

        except User.DoesNotExist:
            try:
                user, created = User.objects.get_or_create(
                    supabase_uid=supabase_uid,
                    defaults={
                        "email":      email,
                        "first_name": user_metadata.get("first_name", ""),
                        "last_name":  user_metadata.get("last_name", ""),
                        "role":       user_metadata.get("role", User.Role.CANDIDATE),
                        "is_active":  True,
                    },
                )
                if created:
                    # get_or_create bypasses UserManager.create_user, so we must
                    # explicitly mark the password unusable — leaving it blank
                    # would produce an empty string hash, not a proper sentinel.
                    user.set_unusable_password()
                    user.save(update_fields=["password"])
                    logger.info("user_auto_created_from_supabase", extra={
                        "supabase_uid": supabase_uid, "email": email,
                    })
                self._request_user_cache = (supabase_uid, user)
                return user
            except Exception as exc:
                logger.error("user_create_from_token_failed", extra={
                    "supabase_uid": supabase_uid, "error": str(exc),
                })
                raise AuthenticationFailed("Could not resolve user account.")

    def authenticate_header(self, request):
        return self.AUTH_HEADER_PREFIX