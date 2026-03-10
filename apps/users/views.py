# =============================================================================
# server/apps/users/views.py   (Supabase edition)
# =============================================================================

import logging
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


class RegisterView(APIView):
    """
    POST /api/v1/auth/register/
    Public endpoint for candidate self-registration.
    Delegates to Supabase Auth and returns tokens (or a confirmation message).
    """
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            data = AuthService.register(**serializer.validated_data)
            return Response(data, status=status.HTTP_201_CREATED)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as exc:
            logger.error("register_view_error", extra={"error": str(exc)})
            return Response({"detail": "Registration failed."}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class LoginView(APIView):
    """
    POST /api/v1/auth/login/
    Authenticate via Supabase. Returns Supabase access_token + refresh_token.

    Response:
    {
        "access_token": "eyJ...",
        "refresh_token": "...",
        "token_type": "bearer",
        "expires_in": 3600,
        "user": { "id": "...", "email": "...", "role": "candidate", ... }
    }

    Client usage:
    - Store access_token and refresh_token securely (httpOnly cookie recommended)
    - Send: Authorization: Bearer <access_token> on every API request
    - When access_token expires, call POST /api/v1/auth/refresh/ with refresh_token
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
            return Response(data, status=status.HTTP_200_OK)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_401_UNAUTHORIZED)
        except Exception as exc:
            logger.error("login_view_error", extra={"error": str(exc)})
            return Response({"detail": "Login failed."}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class TokenRefreshView(APIView):
    """
    POST /api/v1/auth/refresh/
    Exchange a Supabase refresh token for a new access+refresh token pair.
    Refresh tokens are single-use and rotate on each exchange.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = TokenRefreshSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            data = AuthService.refresh_token(serializer.validated_data["refresh_token"])
            return Response(data, status=status.HTTP_200_OK)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_401_UNAUTHORIZED)


class LogoutView(APIView):
    """
    POST /api/v1/auth/logout/
    Revokes the Supabase session. Client should discard both tokens.
    Requires a valid access_token in Authorization header.
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        try:
            # Extract raw token from header to pass to Supabase sign_out
            # auth_header = request.META.get("HTTP_AUTHORIZATION", "")
            # token = auth_header.split(" ", 1)[1] if " " in auth_header else ""
            # AuthService.logout(token)
            # return Response({"detail": "Logged out successfully."}, status=status.HTTP_200_OK)

            # Extract raw token — DRF already validated the token exists (IsAuthenticated)
            auth_header = request.META.get("HTTP_AUTHORIZATION", "")
            parts = auth_header.split(" ", 1)
            token = parts[1].strip() if len(parts) == 2 else ""
            if token:
                AuthService.logout(token)
                return Response({"detail": "Logged out successfully."}, status=status.HTTP_200_OK)

        except Exception as exc:
            logger.warning("logout_view_error", extra={"error": str(exc)})
            return Response({"detail": "Logged out."}, status=status.HTTP_200_OK)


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


class UserViewSet(viewsets.ModelViewSet):
    """
    /api/v1/users/users/
    - me: GET/PATCH own profile (any authenticated user)
    - Admin: CRUD all users + create users of any role
    """
    queryset = User.objects.all().order_by("-created_at")
    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated, IsAdminUser] # All actions require admin except 'me' / 'update_me'
    pagination_class = StandardPagination

    # Security note: destroy() is intentionally admin-only — Account deletion must also
    # call AuthService.delete_user() to remove from Supabase. Override destroy() below.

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

    @action(detail=False, methods=["get"], permission_classes=[IsAuthenticated])
    def me(self, request):
        """Return authenticated user's full profile."""
        return Response(UserSerializer(request.user).data)

    @action(detail=False, methods=["patch"], permission_classes=[IsAuthenticated])
    def update_me(self, request):
        """Update authenticated user's own editable fields."""
        serializer = UserUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        logger.info("user_self_updated", extra={"user_id": str(request.user.id)})
        return Response(UserSerializer(request.user).data)

    @action(detail=False, methods=["post"], permission_classes=[IsAuthenticated, IsAdminUser])
    def admin_create(self, request):
        """Admin creates a user of any role (recruiter, interviewer, etc.)."""
        serializer = AdminCreateUserSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            data = AuthService.admin_create_user(**serializer.validated_data)
            return Response(data, status=status.HTTP_201_CREATED)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)

    def destroy(self, request, *args, **kwargs):
        """
        Override to ensure Supabase user is deleted alongside Django Account.
        TODO: Implement AuthService.delete_user(supabase_uid) when admin deletion is required. 
        """
        instance = self.get_object()
        supabase_uid = str(instance.supabase_uid) if instance.supabase_uid else None
        self.perform_destroy(instance)
        if supabase_uid:
            try:
                from .supabase_client import get_supabase_admin_client
                get_supabase_admin_client().auth.admin.delete_user(supabase_uid)
                logger.info("supabase_user_deleted", extra={"supabase_uid": supabase_uid})
            except Exception as exc:
                logger.error("supabase_user_delete_failed", extra={"supabase_uid": supabase_uid, "error": str(exc)})
                return Response(status=status.HTTP_204_NO_CONTENT)