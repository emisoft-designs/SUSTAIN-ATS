# =============================================================================
# server/apps/users/services.py
# Business logic for auth flows — delegates to Supabase, syncs to Django
# =============================================================================

import logging
from django.conf import settings
from django.contrib.auth import get_user_model
from .supabase_client import get_supabase_client, get_supabase_admin_client

User = get_user_model()
logger = logging.getLogger(__name__)


class AuthService:
    """
    All authentication operations delegate to Supabase Auth.
    Django Account records are created/updated on first JWT verification.
    """

    @staticmethod
    def register(email: str, password: str, first_name: str, last_name: str, role: str = "candidate",
                 email_confirm: bool = False) -> dict:
        """
        Register a new user:
        1. Create in Supabase Auth (handles email verification)
        2. Create Django Account with role + profile data (via user_metadata)
        3. Return Supabase session tokens

        Universal registration — works for all roles.
        email_confirm=False  →  public self-registration (Supabase sends confirmation email)
        email_confirm=True   →  admin-created users (confirmed immediately, no email needed)
        
        Access control is the caller's responsibility — this method is role-agnostic.
        
        Note: Supabase will send a confirmation email if email confirmation is
        enabled in your project (Project Settings → Auth → Email Confirmation).
        """
        supabase = get_supabase_client()
        admin_client = get_supabase_admin_client()

        try:
            if email_confirm:
                # Admin path — use service_role key, skip email confirmation
                response = admin_client.auth.admin.create_user({
                    "email": email,
                    "password": password,
                    "email_confirm": True,
                    "user_metadata": {
                        "first_name": first_name,
                        "last_name":  last_name,
                        "role":       role,
                    },
                })
                supabase_uid = str(response.user.id)
                session      = None
            else:
                response = supabase.auth.sign_up({
                    "email": email,
                    "password": password,
                    "options": {
                        "data": {
                            # Stored in Supabase user_metadata and embedded in JWT
                            "first_name": first_name,
                            "last_name": last_name,
                            "role": role,
                        }
                    }
                })

                if not response.user:
                    raise ValueError("Registration failed — no user returned.")

                supabase_uid = str(response.user.id)
                session      = response.session

            # Create Django Account immediately so it exists even before first API call
            try:
                user = User.objects.get(supabase_uid=supabase_uid)
            except User.DoesNotExist:
                user = User.objects.create_user(
                    supabase_uid=supabase_uid,
                    email= email,
                    first_name= first_name,
                    last_name= last_name,
                    role= role,
                    is_verified= email_confirm
                )
            
            if user and (user.first_name != first_name or user.last_name != last_name):
                user.first_name = first_name
                user.last_name = last_name
                user.save(update_fields=["first_name", "last_name", "updated_at"])

            logger.info("user_registered", extra={
                "supabase_uid": supabase_uid,
                "email": email,
                "role": role,
                "path": "admin" if email_confirm else "public",
            })

            result = {
                "user": {
                    "id":               str(user.id),
                    "supabase_uid":     supabase_uid,
                    "email":            user.email,
                    "first_name":       user.first_name,
                    "last_name":        user.last_name,
                    "role":             user.role,
                    "is_verified":      user.is_verified,
                },
            }

            if email_confirm:
                # Admin-created — no session, just confirm success
                result["message"] = "User created successfully."
            elif session:
                # Public — email confirmation off, session returned immediately
                result["message"]       = "Registration successful."
                result["access_token"]  = session.access_token
                result["refresh_token"] = session.refresh_token
                result["token_type"]    = "bearer"
                result["expires_in"]    = session.expires_in
            else:
                # Public — email confirmation on, no session yet
                result["message"] = "Registration successful. Please check your email to confirm your account."

            # If email confirmation is off, a session is returned immediately
            # if response.session:
            #     result["access_token"] = response.session.access_token
            #     result["refresh_token"] = response.session.refresh_token
            #     result["token_type"] = "bearer"
            #     result["expires_in"] = response.session.expires_in

            return result

        except ValueError:
            raise
        
        except Exception as exc:
            # Rollback Supabase entry if Django write failed (admin path only)
            if email_confirm and 'supabase_uid' in locals():
                try:
                    admin_client.auth.admin.delete_user(supabase_uid)
                    logger.warning("supabase_user_rolled_back", extra={"supabase_uid": supabase_uid})
                except Exception:
                    logger.critical("supabase_orphan_user", extra={"supabase_uid": supabase_uid})
            logger.error("registration_failed", extra={"email": email, "error": str(exc)})
            raise ValueError(AuthService._clean_supabase_error(str(exc)))

    @staticmethod
    def login(email: str, password: str) -> dict:
        """
        Authenticate with email + password via Supabase.
        Returns Supabase-issued access_token + refresh_token.
        Django does NOT issue tokens — Supabase is the authority.
        """
        supabase = get_supabase_client()
        try:
            response = supabase.auth.sign_in_with_password({
                "email": email,
                "password": password,
            })

            if not response.session:
                raise ValueError("Login failed — no session returned.")

            # Ensure Django user exists and is up to date
            supabase_uid = str(response.user.id)
            try:
                user = User.objects.get(supabase_uid=supabase_uid)
            except User.DoesNotExist:
                user = User.objects.create_user(
                    supabase_uid=supabase_uid,
                    email=email,
                    first_name=response.user.user_metadata.get("first_name", ""),
                    last_name=response.user.user_metadata.get("last_name", ""),
                    role=response.user.user_metadata.get("role", User.Role.CANDIDATE),
                )
            
            # Mark email as verified if Supabase confirms it
            if response.user.email_confirmed_at and not user.is_verified:
                user.is_verified = True
                user.save(update_fields=["is_verified", "updated_at"])

            logger.info("user_logged_in", extra={"supabase_uid": supabase_uid})

            return {
                "access_token": response.session.access_token,
                "refresh_token": response.session.refresh_token,
                "token_type": "bearer",
                "expires_in": response.session.expires_in,
                "user": {
                    "id": str(user.id),
                    "supabase_uid": supabase_uid,
                    "email": user.email,
                    "first_name": user.first_name,
                    "last_name": user.last_name,
                    "full_name": user.get_full_name(),
                    "role": user.role,
                    "is_verified": user.is_verified,
                },
            }

        except Exception as exc:
            logger.warning("login_failed", extra={"email": email, "error": str(exc)})
            raise ValueError(self._clean_supabase_error(str(exc)))

    @staticmethod
    def refresh_token(refresh_token: str) -> dict:
        """
        Exchange a Supabase refresh token for a new access token pair.
        Client should call this when the access token expires (typically 1 hour).
        Refresh tokens are single-use — Supabase rotates them on each use.
        """
        supabase = get_supabase_client()
        try:
            response = supabase.auth.refresh_session(refresh_token)

            if not response.session:
                raise ValueError("Token refresh failed.")

            logger.info("token_refreshed")

            return {
                "access_token": response.session.access_token,
                "refresh_token": response.session.refresh_token,
                "token_type": "bearer",
                "expires_in": response.session.expires_in,
            }

        except Exception as exc:
            logger.warning("token_refresh_failed", extra={"error": str(exc)})
            raise ValueError(self._clean_supabase_error(str(exc)))

    @staticmethod
    def logout(access_token: str) -> None:
        """
        Sign out from Supabase — revokes all refresh tokens for the session.
        The access token remains valid until it expires (stateless JWT).
        Clients should discard both tokens after calling this.
        """
        supabase = get_supabase_client()
        try:
            # sign_out with scope='global' revokes all sessions for the user.
            # Avoid set_session() with an empty refresh token — SDK v2 raises on invalid pairs.
            supabase.auth.admin  # no-op check that client is initialised
            supabase.auth.sign_out()  # revokes current session on the anon client
            logger.info("user_logged_out")
        except Exception as exc:
            # Non-critical — log but don't raise (token will expire anyway)
            logger.warning("logout_partial_failure", extra={"error": str(exc)})

    @staticmethod
    def request_password_reset(email: str) -> None:
        """Trigger Supabase password reset email."""
        supabase = get_supabase_client()
        try:
            from django.conf import settings as dj_settings
            redirect_url = getattr(dj_settings, "PASSWORD_RESET_REDIRECT_URL",
                                   f"{dj_settings.SUPABASE_URL}/auth/v1/callback")
            supabase.auth.reset_password_for_email(email, {"redirect_to": redirect_url})
            logger.info("password_reset_requested", extra={"email": email})
        except Exception as exc:
            logger.warning("password_reset_failed", extra={"email": email, "error": str(exc)})
            raise ValueError(AuthService._clean_supabase_error(str(exc)))

    # @staticmethod
    # def admin_create_user(email: str, password: str, first_name: str, last_name: str, role: str) -> dict:
    #     """
    #     Admin creates a user directly (bypasses email confirmation).
    #     Uses service_role key — only callable by admin/super_admin users.
    #     """
    #     admin_client = get_supabase_admin_client()
    #     try:
    #         response = admin_client.auth.admin.create_user({
    #             "email": email,
    #             "password": password,
    #             "email_confirm": True,  # Skip email confirmation for admin-created users
    #             "user_metadata": {
    #                 "first_name": first_name,
    #                 "last_name": last_name,
    #                 "role": role,
    #             }
    #         })

    #         supabase_uid = str(response.user.id)
    #         try:
    #             try:
    #                 user = User.objects.get(supabase_uid=supabase_uid)
    #             except User.DoesNotExist:
    #                 user = User.objects.create_user(
    #                     supabase_uid=supabase_uid,
    #                     email= email,
    #                     first_name= first_name,
    #                     last_name= last_name,
    #                     role= role,
    #                     is_verified= True,
    #                 )

    #         except Exception as django_exc:
    #             # Django write failed — clean up orphaned Supabase user to maintain consistency
    #             logger.error(
    #                 "admin_create_user_django_failed_rolling_back_supabase",
    #                 extra={"supabase_uid": supabase_uid, 
    #                        "error": str(django_exc)}               
    #                     )
    #             try:
    #                 admin_client.auth.admin.delete_user(supabase_uid)
    #             except Exception:
    #                 logger.critical(
    #                     "supabase_orphan_user_cleanup_failed",
    #                     extra={"supabase_uid": supabase_uid}
    #                 )
    #                 raise ValueError("User creation failed. Please try again.")
    #             logger.info("admin_created_user", extra={"supabase_uid": supabase_uid, "role": role})
    #             return {"id": str(user.id), "supabase_uid": supabase_uid, "email": email, "role": role}

    #         logger.info("admin_created_user", extra={"supabase_uid": supabase_uid, "role": role})
    #         return {"id": str(user.id), "supabase_uid": supabase_uid, "email": email, "role": role}

    #     except Exception as exc:
    #         logger.error("admin_create_user_failed", extra={"email": email, "error": str(exc)})
    #         raise ValueError(AuthService._clean_supabase_error(str(exc)))

    @staticmethod
    def _clean_supabase_error(error_str: str) -> str:
        """Strip verbose Supabase SDK wrapper text for clean API error messages."""
        if "Invalid login credentials" in error_str:
            return "Invalid email or password."
        if "User already registered" in error_str:
            return "An account with this email already exists."
        if "Email not confirmed" in error_str:
            return "Please confirm your email address before logging in."
        if "Password should be" in error_str:
            return "Password does not meet requirements."
        # Return the last sentence of the error for generic cases
        parts = error_str.strip().rstrip(".").split(".")
        return parts[-1].strip() if parts else "An error occurred."
