# =============================================================================
# server/apps/users/urls.py   (Supabase edition)
# =============================================================================

from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    RegisterView, LoginView, TokenRefreshView,
    LogoutView, PasswordResetView, PasswordResetConfirmView, UserViewSet
)
app_name = "users"
router = DefaultRouter()
router.register(r"users", UserViewSet, basename="users")

urlpatterns = [
    # Auth endpoints — public
    path("auth/register/", RegisterView.as_view(), name="auth-register"),
    path("auth/login/", LoginView.as_view(), name="auth-login"),
    path("auth/refresh/", TokenRefreshView.as_view(), name="auth-refresh"),
    path("auth/logout/", LogoutView.as_view(), name="auth-logout"),
    path("auth/password-reset/", PasswordResetView.as_view(), name="auth-password-reset"),
    path("auth/password-reset/confirm/", PasswordResetConfirmView.as_view(), name="auth-password-reset-confirm"),

    # User management (admin) + self-service endpoints
    path("", include(router.urls)),
]
