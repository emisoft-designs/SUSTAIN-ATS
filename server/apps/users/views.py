# =============================================================================
# server/apps/users/views.py   (Supabase edition — httpOnly cookie auth)
# =============================================================================
"""
BFF (Backend-for-Frontend) cookie strategy — tokens never reach client-side JS:

  - On login:   access_token + refresh_token written as httpOnly, Secure,
                SameSite cookies ONLY. JSON body contains user data only —
                no tokens — so the frontend cannot accidentally store them
                in localStorage or expose them to XSS.
  - On every API call:  SupabaseJWTAuthentication reads the access_token
                        cookie (or Authorization: Bearer header for non-browser
                        clients such as Postman/mobile).
  - On refresh: reads refresh_token from cookie only; writes fresh pair back
                as cookies. No tokens in response body.
  - On logout:  server-side cookie deletion + Supabase session revoke.

Token verification:
  - RS256 (default): PyJWKClient fetches Supabase JWKS endpoint, verifies
    signature by kid. Keys cached in memory; auto-rotated on unknown kid.
  - HS256 (fallback): SUPABASE_JWT_SECRET used for older Supabase projects.

Cookie names (configurable in settings):
  ACCESS_TOKEN_COOKIE  = "access_token"   (default)
  REFRESH_TOKEN_COOKIE = "refresh_token"  (default)

Required settings:
  COOKIE_SECURE   = not DEBUG   # True in production (HTTPS only)
  COOKIE_SAMESITE = "Lax"       # "Strict" for same-origin, "None" for cross-site
  COOKIE_DOMAIN   = None        # set to ".yourdomain.com" for subdomain sharing
  ACCESS_TOKEN_LIFETIME_SECONDS  = 3600             # must match Supabase JWT expiry
  REFRESH_TOKEN_LIFETIME_SECONDS = 60 * 60 * 24 * 7  # 7 days
"""

import logging
import time
import calendar

import jwt as pyjwt
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ObjectDoesNotExist
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.views import APIView

from core.permissions import IsAdminUser
from core.pagination import StandardPagination
from .models import UserPreference
from .services import AuthService, AccountDeletionService
from .serializers import (
    UserSerializer, UserUpdateSerializer, RegisterSerializer,
    LoginSerializer, TokenRefreshSerializer, PasswordResetSerializer,
    PasswordResetConfirmSerializer, AdminCreateUserSerializer, UserPreferenceSerializer,
)

User = get_user_model()
logger = logging.getLogger(__name__)


# ── Cookie helpers ─────────────────────────────────────────────────────────────

def _cookie_settings(lifetime_seconds: int) -> dict:
    """
    Central place for all cookie security flags.
    Import settings lazily so tests can override them.
    """
    return {
        "max_age":  lifetime_seconds,
        "httponly": True,                                          # JS cannot read — XSS protection
        "secure":   getattr(settings, "COOKIE_SECURE", not settings.DEBUG),  # HTTPS only in prod
        "samesite": getattr(settings, "COOKIE_SAMESITE", "Lax"), # CSRF protection
        "domain":   getattr(settings, "COOKIE_DOMAIN", None),    # None = current domain only
        "path":     "/",
    }

ACCESS_COOKIE  = getattr(settings, "ACCESS_TOKEN_COOKIE",  "access_token")
REFRESH_COOKIE = getattr(settings, "REFRESH_TOKEN_COOKIE", "refresh_token")
# Non-httpOnly — readable by frontend JS and the Next.js edge proxy.
# Contains only the expiry UNIX timestamp, never the token itself.
SESSION_EXP_COOKIE = "session_exp"
ACCESS_TTL     = getattr(settings, "ACCESS_TOKEN_LIFETIME_SECONDS",  3600)
REFRESH_TTL    = getattr(settings, "REFRESH_TOKEN_LIFETIME_SECONDS", 60 * 60 * 24 * 7)


def _set_auth_cookies(response, access_token: str, refresh_token: str) -> None:
    """
    Write the httpOnly JWT cookies AND a non-httpOnly session_exp cookie.

    session_exp is a plain Unix timestamp (seconds since epoch) indicating
    when the access token expires. It is NOT the token itself — it carries
    no secret material. The frontend reads it to:
      • Pre-emptively call /auth/refresh/ before the token expires (proactive
        refresh), avoiding the UX pattern of: API call → 401 → refresh → retry.
      • Allow the Next.js edge proxy to check approximate session freshness
        without decoding the httpOnly JWT.
    """
    response.set_cookie(ACCESS_COOKIE,  access_token,  **_cookie_settings(ACCESS_TTL))
    response.set_cookie(REFRESH_COOKIE, refresh_token, **_cookie_settings(REFRESH_TTL))

    # session_exp: non-httpOnly so JS can read it.  NOT Secure-only on HTTP
    # dev (matching COOKIE_SECURE), SameSite mirrors the JWT cookie setting.
    exp_unix = calendar.timegm(time.gmtime()) + ACCESS_TTL
    response.set_cookie(
        SESSION_EXP_COOKIE,
        str(exp_unix),
        max_age  = ACCESS_TTL,
        httponly = False,            # intentionally readable by JS
        secure   = getattr(settings, "COOKIE_SECURE",   not settings.DEBUG),
        samesite = getattr(settings, "COOKIE_SAMESITE", "Lax"),
        domain   = getattr(settings, "COOKIE_DOMAIN",   None),
        path     = "/",
    )


def _clear_auth_cookies(response) -> None:
    """Expire all three auth cookies immediately (logout / token invalidation)."""
    domain = getattr(settings, "COOKIE_DOMAIN", None)
    response.delete_cookie(ACCESS_COOKIE,      path="/", domain=domain)
    response.delete_cookie(REFRESH_COOKIE,     path="/", domain=domain)
    response.delete_cookie(SESSION_EXP_COOKIE, path="/", domain=domain)


def _get_token_from_request(request) -> str:
    """
    Resolve the bearer token from either:
      1. Authorization: Bearer <token>  header  (Postman, mobile, curl)
      2. access_token httpOnly cookie            (browser)
    Header takes precedence — explicit always wins over implicit.
    """
    auth_header = request.META.get("HTTP_AUTHORIZATION", "")
    if auth_header.startswith("Bearer "):
        return auth_header.split(" ", 1)[1].strip()
    return request.COOKIES.get(ACCESS_COOKIE, "")


# ── Auth Views ─────────────────────────────────────────────────────────────────

class RegisterView(APIView):
    """
    POST /api/v1/auth/register/
    Public endpoint for candidate self-registration.
    Returns tokens in both the JSON body AND httpOnly cookies.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            data = AuthService.register(**serializer.validated_data)
            response = Response(data, status=status.HTTP_201_CREATED)

            # Write cookies only when a session is immediately returned
            # (i.e. email confirmation is disabled in Supabase)
            if "access_token" in data:
                _set_auth_cookies(
                    response,
                    data["access_token"],
                    data["refresh_token"],
                )
            return response

        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as exc:
            logger.error("register_view_error", extra={"error": str(exc)})
            return Response(
                {"detail": "Registration failed."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class LoginView(APIView):
    """
    POST /api/v1/auth/login/
    Authenticate via Supabase.

    Tokens are written as httpOnly, Secure, SameSite cookies ONLY.
    The JSON body contains user data and session metadata — never raw tokens —
    so the frontend cannot accidentally expose them to XSS via localStorage.

    JSON response:
    {
        "token_type": "bearer",
        "expires_in": 3600,
        "user": { "id", "email", "role", ... }
    }
    """
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            data = AuthService.login(
                email=serializer.validated_data["email"],
                password=serializer.validated_data["password"],
            )
            # Tokens go into httpOnly cookies only — never the response body.
            response = Response({
                "token_type": data.get("token_type", "bearer"),
                "expires_in": data.get("expires_in"),
                "user":       data["user"],
            }, status=status.HTTP_200_OK)
            _set_auth_cookies(response, data["access_token"], data["refresh_token"])
            return response

        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_401_UNAUTHORIZED)
        except Exception as exc:
            logger.error("login_view_error", extra={"error": str(exc)})
            return Response(
                {"detail": "Login failed."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


class TokenRefreshView(APIView):
    """
    POST /api/v1/auth/refresh/
    Exchange the refresh_token cookie for a fresh access+refresh token pair.

    Token source: httpOnly refresh_token cookie only.
    Providing a token in the request body is intentionally not supported —
    the BFF model requires all token handling to stay server-side.

    On success: new token pair written to cookies; body contains only
    session metadata (no tokens).

    On failure: stale cookies are cleared; 401 returned.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        refresh_token = request.COOKIES.get(REFRESH_COOKIE)

        if not refresh_token:
            return Response(
                {"detail": "No active session. Please log in."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        try:
            data = AuthService.refresh_token(refresh_token)
            # Write fresh cookies; return session metadata only — no tokens in body.
            response = Response({
                "token_type": data.get("token_type", "bearer"),
                "expires_in": data.get("expires_in"),
            }, status=status.HTTP_200_OK)
            _set_auth_cookies(response, data["access_token"], data["refresh_token"])
            return response

        except ValueError as exc:
            # Token invalid or expired — clear stale cookies
            response = Response({"detail": str(exc)}, status=status.HTTP_401_UNAUTHORIZED)
            _clear_auth_cookies(response)
            return response


class LogoutView(APIView):
    """
    POST /api/v1/auth/logout/
    1. Reads the access token from header or cookie.
    2. Calls Supabase sign_out (revokes the session server-side).
    3. Clears both httpOnly cookies.

    Works for both browser (cookies) and Postman (header) clients.
    Always returns 200 — a failed Supabase revoke still clears local cookies.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        token = _get_token_from_request(request)
        try:
            if token:
                AuthService.logout(token)
        except Exception as exc:
            # Non-fatal — Supabase token expires on its own anyway
            logger.warning("logout_supabase_revoke_failed", extra={"error": str(exc)})

        response = Response(
            {"detail": "Logged out successfully."},
            status=status.HTTP_200_OK,
        )
        _clear_auth_cookies(response)
        return response


class PasswordResetView(APIView):
    """
    POST /api/v1/auth/password-reset/
    Sends a Supabase password reset email.

    Step 1 of the password reset flow:
      1. User submits their email here.
      2. Supabase emails a magic link that redirects to the frontend
         (PASSWORD_RESET_REDIRECT_URL, e.g. http://localhost:3000/reset-password).
      3. The frontend extracts the token from the URL and calls
         POST /api/v1/auth/password-reset/confirm/ with the token + new password.

    Always returns 200 — no enumeration of registered emails.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            AuthService.request_password_reset(serializer.validated_data["email"])
        except Exception:
            pass  # Silent — don't reveal if email exists
        return Response(
            {"detail": "If an account exists for this email, a password reset link has been sent."},
            status=status.HTTP_200_OK,
        )


class PasswordResetConfirmView(APIView):
    """
    POST /api/v1/auth/password-reset/confirm/

    Step 3 of the password reset flow — sets the new password and returns a
    fresh login session so the user is signed in immediately.

    Request body — provide the token from the email link AND the new password:

      Implicit flow (token arrives in URL fragment  #access_token=...&type=recovery):
        {
          "access_token": "<token from URL fragment>",
          "new_password": "MyNewP@ssword1"
        }

      PKCE flow (token arrives in URL query string  ?token_hash=...&type=recovery):
        {
          "token_hash": "<token_hash from URL query string>",
          "new_password": "MyNewP@ssword1"
        }

    Successful response (200):
        {
          "detail": "Password updated. You are now signed in.",
          "user": { ... }
        }

    Tokens are written as httpOnly cookies only — never in the response body.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            data = AuthService.confirm_password_reset(
                new_password=serializer.validated_data["new_password"],
                access_token=serializer.validated_data.get("access_token") or None,
                token_hash=serializer.validated_data.get("token_hash") or None,
            )
            # Tokens go into httpOnly cookies only.
            response = Response({
                "detail": "Password updated. You are now signed in.",
                "user":   data.get("user"),
            }, status=status.HTTP_200_OK)
            if "access_token" in data:
                _set_auth_cookies(response, data["access_token"], data["refresh_token"])
            return response
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as exc:
            logger.error("password_reset_confirm_error", extra={"error": str(exc)})
            return Response(
                {"detail": "Password reset failed. Please request a new reset link."},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )


def _get_role_profile(user):
    """
    Return serialized role-specific profile data, or None if not found.
    All imports are lazy to prevent circular imports at startup.
    Uses filter().first() instead of get() to avoid DoesNotExist exceptions
    on missing profiles — returns None gracefully instead.
    """
    try:
        if user.role == 'candidate':
            from apps.candidates.models import CandidateProfile
            from apps.candidates.serializers import CandidateProfileSummarySerializer
            profile = CandidateProfile.objects.filter(user=user).first()
            return CandidateProfileSummarySerializer(profile).data if profile else None

        elif user.role == 'recruiter':
            from apps.recruiters.models import RecruiterProfile
            from apps.recruiters.serializers import RecruiterProfileSerializer
            profile = RecruiterProfile.objects.filter(user=user).first()
            return RecruiterProfileSerializer(profile).data if profile else None

        elif user.role == 'interviewer':
            from apps.interviews.models import InterviewerProfile
            from apps.interviews.serializers import InterviewerProfileSerializer
            profile = InterviewerProfile.objects.filter(user=user).first()
            return InterviewerProfileSerializer(profile).data if profile else None

        elif user.role == 'board':
            from apps.analytics.models import BoardMemberProfile
            from apps.analytics.serializers import BoardMemberProfileSerializer
            profile = BoardMemberProfile.objects.filter(user=user).first()
            return BoardMemberProfileSerializer(profile).data if profile else None

        elif user.role in ('admin', 'super_admin'):
            from apps.admins.models import AdminProfile
            from apps.admins.serializers import AdminProfileSerializer
            profile = AdminProfile.objects.filter(user=user).first()
            return AdminProfileSerializer(profile).data if profile else None

    except ObjectDoesNotExist:
        return None
    except Exception as exc:
        logger.warning("get_role_profile_error", extra={"user_id": str(user.id), "error": str(exc)})
        return None


def _try_silent_refresh(request, response) -> bool:
    """
    If the current access token is close to expiry (within REFRESH_THRESHOLD_SECONDS),
    silently exchange the refresh token and write fresh cookies onto the response.

    Returns True if a refresh was performed, False otherwise.
    """
    REFRESH_THRESHOLD = getattr(settings, "REFRESH_THRESHOLD_SECONDS", 300)  # 5 min default

    refresh_token = request.COOKIES.get(REFRESH_COOKIE)
    if not refresh_token:
        return False  # Not a cookie-based client

    try:
        current_token = request.COOKIES.get(ACCESS_COOKIE, "")
        if not current_token:
            return False

        # Decode WITHOUT verification just to read the exp claim.
        # The token was already fully verified by SupabaseJWTAuthentication.
        # Must include all supported algorithms — pyjwt validates alg header
        # even when verify_signature=False, so omitting RS256/ES256 would
        # raise InvalidAlgorithmError for the default Supabase RS256 tokens.
        unverified = pyjwt.decode(
            current_token,
            options={"verify_signature": False},
            algorithms=["HS256", "RS256", "ES256"],
        )
        seconds_remaining = unverified.get("exp", 0) - int(time.time())

        if seconds_remaining > REFRESH_THRESHOLD:
            return False  # Still fresh — nothing to do

    except Exception:
        return False

    # Token is within the threshold window — exchange for a fresh pair
    try:
        data = AuthService.refresh_token(refresh_token)
        _set_auth_cookies(response, data["access_token"], data["refresh_token"])
        logger.debug("silent_token_refresh_performed", extra={"user_id": str(request.user.id)})
        return True
    except Exception as exc:
        logger.warning("silent_token_refresh_failed", extra={
            "user_id": str(request.user.id), "error": str(exc)
        })
        _clear_auth_cookies(response)
        return False
    
class UserViewSet(viewsets.ModelViewSet):
    """
    /api/v1/users/users/

    Cookie behaviour — handled centrally in finalize_response():
      ┌─────────────────────────────┬────────────────────────────────────────┐
      │ Client type                 │ What happens                           │
      ├─────────────────────────────┼────────────────────────────────────────┤
      │ Browser (cookie auth)       │ Cookies re-affirmed on every response. │
      │                             │ Silently refreshed if near expiry.     │
      │                             │ Cleared on logout / self-delete.       │
      ├─────────────────────────────┼────────────────────────────────────────┤
      │ Postman / mobile (header)   │ No cookies set or read. Unaffected.    │
      └─────────────────────────────┴────────────────────────────────────────┘

    finalize_response() is the single interception point — it runs on every
    action (me, update_me, list, retrieve, create, update, partial_update,
    destroy, admin_create) without any action needing individual cookie calls.
    """
    # Defer heavy/unused fields for list/detail admin views.
    # Fields like deletion_executed_at are only needed in specific admin actions.
    queryset = User.objects.defer(
        "deletion_executed_at", "last_login",
    ).order_by("-created_at")
    serializer_class   = UserSerializer
    permission_classes = [IsAuthenticated, IsAdminUser]
    pagination_class   = StandardPagination

    # ── Central cookie management ─────────────────────────────────────────────

    def finalize_response(self, request, response, *args, **kwargs):
        """
        Called by DRF after EVERY action before the response is sent to the client.
        Single source of truth for all cookie logic in this ViewSet.

        Decision tree:
          1. No access_token cookie present → Postman/mobile client → skip entirely
          2. Error response (4xx/5xx)       → don't extend a failed/invalid session
          3. Self-delete flagged            → clear both cookies immediately
          4. Token near expiry              → silent refresh (new token pair written)
          5. Token still fresh              → re-affirm cookies (reset max_age timer)
        """
        response = super().finalize_response(request, response, *args, **kwargs)

        # 1. Cookie-only logic — header clients are completely unaffected
        if not request.COOKIES.get(ACCESS_COOKIE):
            return response

        # 2. Never extend a session on error responses
        if hasattr(response, "status_code") and response.status_code >= 400:
            return response

        # 3. Self-delete: clear the session immediately
        if getattr(self, "_self_delete", False):
            _clear_auth_cookies(response)
            return response

        # 4 & 5. Need an authenticated user to proceed
        if not hasattr(request, "user") or not request.user or not request.user.is_authenticated:
            return response

        # Try silent refresh first; if not needed, just re-affirm to reset max_age
        refreshed = _try_silent_refresh(request, response)
        if not refreshed:
            access_token  = request.COOKIES.get(ACCESS_COOKIE, "")
            refresh_token = request.COOKIES.get(REFRESH_COOKIE, "")
            if access_token:
                _set_auth_cookies(response, access_token, refresh_token)

        return response

    # ── Serializer / permission routing ──────────────────────────────────────

    def get_serializer_class(self):
        if self.action in ("update", "partial_update", "update_me"):
            return UserUpdateSerializer
        if self.action == "admin_create":
            return AdminCreateUserSerializer
        if self.action in ("preferences", "update_preferences"):
            return UserPreferenceSerializer
        return UserSerializer

    def get_permissions(self):
        if self.action in ("me", "update_me", "preferences", "update_preferences"):
            return [IsAuthenticated()]
        return super().get_permissions()

    # ── Actions ───────────────────────────────────────────────────────────────

    @action(detail=False, methods=["get"], permission_classes=[IsAuthenticated])
    def me(self, request):
        """
        GET /api/v1/users/users/me/
        Returns authenticated user's account + optional role-specific profile.
        Pass ?include_profile=true to embed the role-specific profile.
        Cookies: managed automatically by finalize_response().
        """
        user = request.user
        data = UserSerializer(user).data

        if request.query_params.get("include_profile") == "true":
            data["profile"] = _get_role_profile(user)

        return Response(data)

    @action(detail=False, methods=["patch"], permission_classes=[IsAuthenticated])
    def update_me(self, request):
        """
        PATCH /api/v1/users/users/update_me/
        Update own editable fields.
        Cookies: managed automatically by finalize_response().
        """
        serializer = UserUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        logger.info("user_self_updated", extra={"user_id": str(request.user.id)})
        return Response(UserSerializer(request.user).data)

    # ── User Preferences ──────────────────────────────────────────────────────

    @action(detail=False, methods=["get"], url_path="me/preferences",
            permission_classes=[IsAuthenticated])
    def preferences(self, request):
        """
        GET /api/v1/users/users/me/preferences/

        Returns the authenticated user's personalisation preferences.
        The row is auto-created with sensible defaults if it doesn't exist yet.
        """
        pref, _ = UserPreference.objects.get_or_create(
            user=request.user,
            defaults=UserPreference.get_defaults(request.user.role),
        )
        return Response(UserPreferenceSerializer(pref).data)

    @action(detail=False, methods=["patch"], url_path="me/preferences/update",
            permission_classes=[IsAuthenticated])
    def update_preferences(self, request):
        """
        PATCH /api/v1/users/users/me/preferences/update/

        Partial-update the user's preferences.  Any omitted fields are left unchanged.

        Example payloads:
          {"theme": "dark"}
          {"timezone": "Europe/London", "language": "fr"}
          {"job_alert_preferences": {"alerts_enabled": true, "keywords": ["python", "ml"]}}
          {"privacy_settings": {"show_phone": false}}
          {"dashboard_layout": {"widgets": [{"id": "funnel", "visible": true, "order": 1}]}}
        """
        pref, _ = UserPreference.objects.get_or_create(
            user=request.user,
            defaults=UserPreference.get_defaults(request.user.role),
        )
        serializer = UserPreferenceSerializer(pref, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)

        # Deep-merge JSON fields so a partial update doesn't wipe existing keys.
        # e.g. PATCH {"privacy_settings": {"show_phone": true}} should only
        # toggle show_phone, leaving profile_visible etc. unchanged.
        for json_field in ('privacy_settings', 'job_alert_preferences', 'dashboard_layout'):
            if json_field in request.data:
                current = getattr(pref, json_field) or {}
                current.update(serializer.validated_data[json_field])
                serializer.validated_data[json_field] = current

        # save() updates the pref instance in-place — re-use it for the response
        # to avoid a second DB read.
        updated = serializer.save()
        logger.info("user_preferences_updated", extra={"user_id": str(request.user.id)})
        return Response(UserPreferenceSerializer(updated).data)

    @action(
        detail=False,
        methods=["post"],
        permission_classes=[IsAuthenticated, IsAdminUser],
    )
    def admin_create(self, request):
        """
        POST /api/v1/users/users/admin_create/
        Admin creates a user of any role.
        Cookies: managed automatically by finalize_response().
        """
        serializer = AdminCreateUserSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            data = AuthService.admin_create_user(**serializer.validated_data)
            return Response(data, status=status.HTTP_201_CREATED)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    # ── Self-service deletion ─────────────────────────────────────────────────

    @action(detail=False, methods=["delete"], url_path="me/delete",
            permission_classes=[IsAuthenticated])
    def delete_me(self, request):
        """
        DELETE /api/v1/users/users/me/delete/

        User requests soft-deletion of their own account.
        The account remains fully active for 30 days.
        Logging back in within that window automatically cancels the deletion.
        After 30 days a scheduled Celery task anonymises the account permanently.
        """
        user = request.user
        if user.is_pending_deletion:
            return Response(
                {"detail": (
                    f"Your account is already scheduled for deletion on "
                    f"{user.deletion_scheduled_at.strftime('%d %B %Y') if user.deletion_scheduled_at else 'soon'}. "
                    f"Log in again or call /me/cancel-deletion/ to cancel."
                )},
                status=status.HTTP_409_CONFLICT,
            )
        AccountDeletionService.request_soft_delete(user, requested_by=user)
        self._self_delete = False  # cookies NOT cleared yet — grace period active
        return Response(
            {"detail": (
                "Your account has been scheduled for deletion in 30 days. "
                "Simply log back in before that date to cancel this action."
            )},
            status=status.HTTP_200_OK,
        )

    @action(detail=False, methods=["post"], url_path="me/cancel-deletion",
            permission_classes=[IsAuthenticated])
    def cancel_my_deletion(self, request):
        """
        POST /api/v1/users/users/me/cancel-deletion/

        Explicitly cancel a pending account deletion within the 30-day grace period.
        Note: simply logging in is enough to cancel — this endpoint is for
        clients that want an explicit confirmation step.
        """
        cancelled = AccountDeletionService.cancel_deletion(request.user)
        if cancelled:
            return Response({"detail": "Account deletion cancelled. Your account is fully active."})
        return Response(
            {"detail": "No pending deletion found for this account."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # ── Admin soft-delete actions ─────────────────────────────────────────────

    @action(detail=True, methods=["post"], url_path="soft-delete",
            permission_classes=[IsAuthenticated, IsAdminUser])
    def admin_soft_delete(self, request, pk=None):
        """
        POST /api/v1/users/users/{id}/soft-delete/

        Admin schedules a user's account for deletion with a 30-day grace period.
        A notification is sent to the user warning them of the upcoming deletion.
        The user can log back in within 30 days to cancel automatically.
        """
        target = self.get_object()
        if target.is_pending_deletion:
            return Response(
                {"detail": "This account is already scheduled for deletion."},
                status=status.HTTP_409_CONFLICT,
            )
        AccountDeletionService.request_soft_delete(target, requested_by=request.user)
        return Response(
            {"detail": f"Account for {target.email} scheduled for deletion in 30 days."}
        )

    @action(detail=True, methods=["post"], url_path="cancel-deletion",
            permission_classes=[IsAuthenticated, IsAdminUser])
    def admin_cancel_deletion(self, request, pk=None):
        """
        POST /api/v1/users/users/{id}/cancel-deletion/

        Admin cancels a pending deletion for a user.
        """
        target = self.get_object()
        cancelled = AccountDeletionService.cancel_deletion(target)
        if cancelled:
            return Response({"detail": f"Deletion cancelled for {target.email}."})
        return Response(
            {"detail": "No pending deletion found for this account."},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # ── Hard delete (super_admin only) ────────────────────────────────────────

    def destroy(self, request, *args, **kwargs):
        """
        DELETE /api/v1/users/users/{id}/

        Hard-deletes a user from Django AND Supabase Auth.
        Super Admin only — this is immediate and irreversible.
        For a 30-day grace-period deletion use POST /{id}/soft-delete/ instead.

        Sets _self_delete flag so finalize_response() clears cookies when
        the authenticated user is deleting their own account.
        """
        instance     = self.get_object()
        supabase_uid = str(instance.supabase_uid) if instance.supabase_uid else None

        self._self_delete = (instance.pk == request.user.pk)

        self.perform_destroy(instance)

        if supabase_uid:
            try:
                from .supabase_client import get_supabase_admin_client
                get_supabase_admin_client().auth.admin.delete_user(supabase_uid)
                logger.info("supabase_user_deleted", extra={"supabase_uid": supabase_uid})
            except Exception as exc:
                logger.error("supabase_user_delete_failed", extra={
                    "supabase_uid": supabase_uid, "error": str(exc),
                })

        return Response(status=status.HTTP_204_NO_CONTENT)