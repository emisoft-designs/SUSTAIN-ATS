# =============================================================================
# server/apps/users/views.py   (Supabase edition — httpOnly cookie auth)
# =============================================================================
"""
Cookie strategy:
  - On login/register:  access_token + refresh_token written as httpOnly,
                        Secure, SameSite=Lax cookies by the server.
  - On every API call:  SupabaseJWTAuthentication reads the cookie as a
                        fallback when no Authorization header is present.
  - On refresh:         reads refresh_token from cookie, writes new pair back.
  - On logout:          server-side cookie deletion + Supabase session revoke.

Header auth (Authorization: Bearer <token>) still works — Postman and
mobile clients continue to work unchanged.  Cookie auth is the browser path.

Cookie names (configurable in settings):
  ACCESS_TOKEN_COOKIE  = "access_token"   (default)
  REFRESH_TOKEN_COOKIE = "refresh_token"  (default)

Required settings additions:
  COOKIE_SECURE   = not DEBUG   # True in production (HTTPS only)
  COOKIE_SAMESITE = "Lax"       # "Strict" for tighter security, "None" for cross-site
  COOKIE_DOMAIN   = None        # set to ".yourdomain.com" for subdomain sharing
  ACCESS_TOKEN_COOKIE  = "access_token"
  REFRESH_TOKEN_COOKIE = "refresh_token"
  ACCESS_TOKEN_LIFETIME_SECONDS  = 3600        # 1 hour (match Supabase setting)
  REFRESH_TOKEN_LIFETIME_SECONDS = 60 * 60 * 24 * 7  # 7 days
"""

import logging
from django.conf import settings
from django.contrib.auth import get_user_model
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.views import APIView

from core.permissions import IsAdminUser
from core.pagination import StandardPagination
from .services import AuthService
from .serializers import (
    UserSerializer, UserUpdateSerializer, RegisterSerializer,
    LoginSerializer, TokenRefreshSerializer, PasswordResetSerializer,
    AdminCreateUserSerializer,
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
ACCESS_TTL     = getattr(settings, "ACCESS_TOKEN_LIFETIME_SECONDS",  3600)
REFRESH_TTL    = getattr(settings, "REFRESH_TOKEN_LIFETIME_SECONDS", 60 * 60 * 24 * 7)


def _set_auth_cookies(response, access_token: str, refresh_token: str) -> None:
    """Write both tokens as httpOnly cookies onto a DRF Response."""
    response.set_cookie(ACCESS_COOKIE,  access_token,  **_cookie_settings(ACCESS_TTL))
    response.set_cookie(REFRESH_COOKIE, refresh_token, **_cookie_settings(REFRESH_TTL))


def _clear_auth_cookies(response) -> None:
    """Expire both cookies immediately (logout / token invalidation)."""
    response.delete_cookie(ACCESS_COOKIE,  path="/", domain=getattr(settings, "COOKIE_DOMAIN", None))
    response.delete_cookie(REFRESH_COOKIE, path="/", domain=getattr(settings, "COOKIE_DOMAIN", None))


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
    Returns tokens in JSON body AND writes httpOnly cookies.

    JSON response (unchanged — Postman / mobile clients read this):
    {
        "access_token":  "eyJ...",
        "refresh_token": "...",
        "token_type":    "bearer",
        "expires_in":    3600,
        "user": { ... }
    }

    Browser clients should ignore the body tokens and rely on cookies.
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
            response = Response(data, status=status.HTTP_200_OK)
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
    Exchange a Supabase refresh token for a new access+refresh token pair.
    Reads refresh_token from:
      1. Request body  {"refresh_token": "..."}   (Postman / mobile)
      2. httpOnly cookie                           (browser — body can be empty)
    Writes new token pair back to cookies.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        # Prefer explicit body, fall back to cookie
        refresh_token = (
            request.data.get("refresh_token")
            or request.COOKIES.get(REFRESH_COOKIE)
        )

        if not refresh_token:
            return Response(
                {"detail": "refresh_token is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            data = AuthService.refresh_token(refresh_token)
            response = Response(data, status=status.HTTP_200_OK)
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
    Sends a Supabase password reset email. Always returns 200 (no enumeration).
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

def _get_role_profile(user):
    """
    Return serialized role-specific profile data, or None if not found.
    All imports are lazy to prevent circular imports at startup.
    """
    try:
        if user.role == 'candidate':
            from apps.candidates.models import CandidateProfile
            from apps.candidates.serializers import CandidateProfileSummarySerializer
            profile = CandidateProfile.objects.get(user=user)
            return CandidateProfileSummarySerializer(profile).data

        elif user.role == 'recruiter':
            from apps.recruiters.models import RecruiterProfile
            from apps.recruiters.serializers import RecruiterProfileSerializer
            profile = RecruiterProfile.objects.get(user=user)
            return RecruiterProfileSerializer(profile).data

        elif user.role == 'interviewer':
            from apps.interviews.models import InterviewerProfile
            from apps.interviews.serializers import InterviewerProfileSerializer
            profile = InterviewerProfile.objects.get(user=user)
            return InterviewerProfileSerializer(profile).data

        elif user.role == 'board':
            from apps.analytics.models import BoardMemberProfile
            from apps.analytics.serializers import BoardMemberProfileSerializer
            profile = BoardMemberProfile.objects.get(user=user)
            return BoardMemberProfileSerializer(profile).data

        elif user.role in ('admin', 'super_admin'):
            from apps.admins.models import AdminProfile
            from apps.admins.serializers import AdminProfileSerializer
            profile = AdminProfile.objects.get(user=user)
            return AdminProfileSerializer(profile).data

    except Exception:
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
        import jwt as pyjwt
        import time

        current_token = request.COOKIES.get(ACCESS_COOKIE, "")
        if not current_token:
            return False

        # Decode WITHOUT verification just to read the exp claim.
        # The token was already fully verified by SupabaseJWTAuthentication.
        unverified        = pyjwt.decode(current_token, options={"verify_signature": False}, algorithms=["HS256"])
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
    queryset           = User.objects.all().order_by("-created_at")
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
        return UserSerializer

    def get_permissions(self):
        if self.action in ("me", "update_me"):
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

    def destroy(self, request, *args, **kwargs):
        """
        DELETE /api/v1/users/users/{id}/
        Removes from Django AND Supabase Auth.
        Sets _self_delete = True so finalize_response() clears cookies when
        the authenticated user is deleting their own account.
        """
        instance     = self.get_object()
        supabase_uid = str(instance.supabase_uid) if instance.supabase_uid else None

        # Flag for finalize_response() — must be set before return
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