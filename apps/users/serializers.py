# =============================================================================
# server/apps/users/serializers.py   (Supabase edition)
# =============================================================================

from django.contrib.auth import get_user_model
from rest_framework import serializers

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(source="get_full_name", read_only=True)

    class Meta:
        model = User
        fields = [
            "id", "supabase_uid", "email", "first_name", "last_name", "full_name",
            "phone_number", "role", 'avatar_url', "is_active", "is_verified", "created_at",
        ]
        read_only_fields = ["id", "supabase_uid", "email", "is_verified", "created_at"]


class UserUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["first_name", "last_name", "phone_number", "department", "avatar_url"]


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    role = serializers.ChoiceField(
        choices=[
            (User.Role.CANDIDATE, "Candidate"),
            (User.Role.RECRUITER, "Recruiter")
        ], 
        default=User.Role.CANDIDATE,
        required=False,
    )

    def validate_email(self, value: str) -> str:
        """Normalise to lowercase — Supabase lowercases emails on sign-up."""
        return value.lower().strip()

class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)

    def validate_email(self, value: str) -> str:
        return value.lower().strip()

class TokenRefreshSerializer(serializers.Serializer):
    refresh_token = serializers.CharField()


class PasswordResetSerializer(serializers.Serializer):
    email = serializers.EmailField()


class AdminCreateUserSerializer(serializers.Serializer):
    """Admin creates users of any role — bypasses email confirmation."""
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    role = serializers.ChoiceField(choices=User.Role.choices)
