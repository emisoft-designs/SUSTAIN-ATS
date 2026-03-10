# =============================================================================
# server/apps/users/admin.py   (Supabase edition)
# =============================================================================

from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.contrib.auth import get_user_model

User = get_user_model()


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ["email", "supabase_uid", "first_name", "last_name", "role", "is_active", "is_verified", "created_at"]
    list_filter = ["role", "is_active", "is_verified", "created_at"]
    search_fields = ["email", "first_name", "last_name", "supabase_uid"]
    ordering = ["-created_at"]
    readonly_fields = ["supabase_uid", "created_at", "last_login"]

    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Supabase", {"fields": ("supabase_uid",)}),
        ("Personal Info", {"fields": ("first_name", "last_name", "phone_number", "department")}),
        ("Permissions", {"fields": ("role", "is_active", "is_staff", "is_superuser", "is_verified")}),
        ("Dates", {"fields": ("last_login", "created_at")}),
    )
    add_fieldsets = (
        (None, {
            "classes": ("wide",),
            "fields": ("email", "first_name", "last_name", "password1", "password2", "role"),
        }),
    )