"""
server/apps/admin_app/services.py

Service layer for all admin operations:
  - UserManagementService   : CRUD users with privilege controls
  - AdminEmailService       : targeted + bulk email sending
  - AdminChatService        : in-app admin messaging to any user
  - SystemConfigService     : runtime platform configuration
  - AdminNoteService        : resource annotation
"""
import logging
import uuid
from typing import Optional

from django.contrib.auth import get_user_model 
from django.template import Template, Context 
from apps.users.services import AuthService

from .models import (
    AdminEmailTemplate, AdminEmailLog, AdminChatMessage,
    AdminNote, SystemConfiguration,
)

User = get_user_model()
logger = logging.getLogger('apps.admin_app')


INTERNAL_ROLES = {
    User.Role.RECRUITER,
    User.Role.INTERVIEWER,
    User.Role.BOARD,
    User.Role.ADMIN,
    User.Role.SUPER_ADMIN,
}


# ── User Management ───────────────────────────────────────────────────────────

class AdminUserService:
    """
    Handles all user management operations performed by admins.
    Delegates auth/account creation to AuthService.
    All methods here require the caller to have already verified admin permissions.
    """
    # Roles that only a super_admin may assign
    SUPER_ADMIN_ONLY_ROLES = {'super_admin', 'admin', 'board'}

    @classmethod
    def create_user(cls, admin_user, email: str, password: str, first_name: str,
                    last_name: str, role: str, department: str = "") -> dict:
        """
        Admin creates an internal user account.
        - Supabase Auth entry created immediately (email_confirm=True)
        - Django profile created and pre-verified
        - Works for all roles including admin and super_admin
        """
        cls._check_role_permission(admin_user, role)

        result = AuthService.register(
            email=email,
            password=password,
            first_name=first_name,
            last_name=last_name,
            role=role,
            email_confirm=True,         # admin-created = pre-confirmed
        )

        # Update department if supplied — register() doesn't handle this field
        if department:
            User.objects.filter(supabase_uid=result["user"]["supabase_uid"]).update(
                department=department
            )

        # Audit log
        from apps.analytics.services import AuditService
        AuditService.log(
            actor=admin_user,
            action='user.admin_created',
            category='user',
            resource_type='User',
            resource_id=result["user"]["id"],
            details={'email': email, 'role': role, 'created_by': str(admin_user.id)},
        )

        # Notify the new user
        from apps.notifications.tasks import send_notification
        send_notification.delay(
            user_id=str(result['user']['id']),
            notification_type='account_created',
            title='Welcome to the Platform',
            message=f'Your account has been created with the role: {role}.',
            data={'role': role},
        )
        return result

    @classmethod
    def update_user(cls, admin_user, target_user, validated_data: dict):
        """Update user profile fields. Role changes handled separately."""
        role = validated_data.get('role')
        if role:
            cls._check_role_permission(admin_user, role)

        for attr, value in validated_data.items():
            setattr(target_user, attr, value)
        target_user.save()


        from apps.analytics.services import AuditService
        AuditService.log(
            actor=admin_user,
            action='user.admin_updated',
            category='user',
            resource_type='User',
            resource_id=target_user.id,
            details={'changes': validated_data},
        )
        return target_user

    @classmethod
    def change_role(cls, admin_user, target_user, new_role: str, reason: str = "") -> None:
        """
        Change a user's role. Signal in users/signals.py handles
        creating the new role profile automatically.
        Stamps _old_role so the signal knows what changed.
        """
        cls._check_role_permission(admin_user, new_role)

        old_role = target_user.role
        target_user.role = new_role
        target_user.save(update_fields=["role", "updated_at"])
        
        from apps.analytics.services import AuditService
        AuditService.log(
            actor=admin_user,
            action='user.role_updated',
            category='permission',
            resource_type='User',
            resource_id=target_user.id,
            details={'old_role': old_role, 'new_role': new_role, 'reason': reason},
        )

        from apps.notifications.tasks import send_notification
        send_notification.delay(
            user_id=str(target_user.id),
            notification_type='role_changed',
            title='Your Role Has Been Updated',
            message=f'Your platform role has been changed from {old_role} to {new_role}.',
            data={'old_role': old_role, 'new_role': new_role},
        )
        return target_user

    @staticmethod
    def deactivate_user(cls, admin_user, target_user) -> None:

        cls._check_role_permission(admin_user, target_user.role)
        
        target_user.is_active = False
        target_user.save(update_fields=["is_active", "updated_at"])

        # Revoke Supabase session
        try:
            from apps.users.supabase_client import get_supabase_admin_client
            client = get_supabase_admin_client()
            if target_user.supabase_uid:
                client.auth.admin.update_user_by_id(
                    str(target_user.supabase_uid), {'ban_duration': 'none'}
                )
        except Exception as exc:
            logger.warning(f"Supabase suspend failed for {target_user.id}: {exc}")

        from apps.analytics.services import AuditService
        AuditService.log(
            actor=admin_user,
            action='user.suspended',
            category='user',
            resource_type='User',
            resource_id=target_user.id,
        )
        return target_user

    @classmethod
    def reactivate_user(cls, admin_user, target_user) -> None:
        cls._check_role_permission(admin_user, target_user.role)
        target_user.is_active = True
        target_user.save(update_fields=["is_active", "updated_at"])

        from apps.analytics.services import AuditService
        AuditService.log(
            actor=admin_user,
            action='user.activated',
            category='user',
            resource_type='User',
            resource_id=target_user.id,
        )
        return target_user
    
    @classmethod
    def delete_user(cls, admin_user, target_user: User):
        """Hard delete — removes from Supabase Auth and Django."""
        if admin_user.role != User.Role.SUPER_ADMIN:
            raise PermissionError("Only super admins can permanently delete users.")

        email = target_user.email
        uid   = target_user.supabase_uid

        try:
            from apps.users.supabase_client import get_supabase_admin_client
            client = get_supabase_admin_client()
            if uid:
                client.auth.admin.delete_user(str(uid))
        except Exception as exc:
            logger.warning(f"Supabase delete failed for {target_user.id}: {exc}")

        from apps.analytics.services import AuditService
        AuditService.log(
            actor=admin_user,
            action='user.deleted',
            category='user',
            resource_type='User',
            resource_id=target_user.id,
            details={'email': email},
        )
        target_user.delete()

    @staticmethod
    def _check_role_permission(admin_user, role: str):
        restricted = AdminUserService.SUPER_ADMIN_ONLY_ROLES
        if role in restricted and admin_user.role != User.Role.SUPER_ADMIN:
            raise PermissionError(
                f"Only super admins can assign the '{role}' role."
            )


# class UserManagementService:

#     # Roles that only a super_admin may assign
#     SUPER_ADMIN_ONLY_ROLES = {'super_admin', 'admin', 'board'}

#     @classmethod
#     def create_user(cls, admin_user, email: str, first_name: str, last_name: str,
#                     role: str, password: str, department: str = '') -> User:
#         """Create a new user via Supabase Auth + Django Account."""
#         cls._check_role_permission(admin_user, role)

#         from apps.users.supabase_client import get_supabase_admin_client
#         client = get_supabase_admin_client()

#         # Create in Supabase Auth
#         res = client.auth.admin.create_user({
#             'email':    email,
#             'password': password,
#             'email_confirm': True,
#             'user_metadata': {
#                 'first_name': first_name,
#                 'last_name':  last_name,
#                 'role':       role,
#             },
#         })
#         supabase_uid = res.user.id if res.user else None

#         user = User.objects.create_user(
#             supabase_uid = supabase_uid,
#             email        = email,
#             first_name   = first_name,
#             last_name    = last_name,
#             role         = role,
#             department   = department,
#             is_active    = True,
#             is_verified  = True,
#             password     = '!',
#         )

#         # Audit log
#         from apps.analytics.services import AuditService
#         AuditService.log(
#             actor=admin_user,
#             action='user.admin_created',
#             category='user',
#             resource_type='User',
#             resource_id=user.id,
#             details={'email': email, 'role': role, 'created_by': str(admin_user.id)},
#         )

#         # Notify the new user
#         from apps.notifications.tasks import send_notification
#         send_notification.delay(
#             user_id=str(user.id),
#             notification_type='account_created',
#             title='Welcome to the Platform',
#             message=f'Your account has been created with the role: {role}.',
#             data={'role': role},
#         )
#         return user

#     @classmethod
#     def update_user(cls, admin_user, target_user: User, data: dict) -> User:
#         role = data.get('role')
#         if role:
#             cls._check_role_permission(admin_user, role)

#         for field, value in data.items():
#             setattr(target_user, field, value)
#         target_user.save()

#         from apps.analytics.services import AuditService
#         AuditService.log(
#             actor=admin_user,
#             action='user.admin_updated',
#             category='user',
#             resource_type='User',
#             resource_id=target_user.id,
#             details={'changes': data},
#         )
#         return target_user

#     @classmethod
#     def change_role(cls, admin_user, target_user: User, new_role: str, reason: str = '') -> User:
#         cls._check_role_permission(admin_user, new_role)
#         old_role = target_user.role
#         target_user.role = new_role
#         target_user.save(update_fields=['role', 'updated_at'])

#         from apps.analytics.services import AuditService
#         AuditService.log(
#             actor=admin_user,
#             action='user.role_updated',
#             category='permission',
#             resource_type='User',
#             resource_id=target_user.id,
#             details={'old_role': old_role, 'new_role': new_role, 'reason': reason},
#         )

#         from apps.notifications.tasks import send_notification
#         send_notification.delay(
#             user_id=str(target_user.id),
#             notification_type='role_changed',
#             title='Your Role Has Been Updated',
#             message=f'Your platform role has been changed from {old_role} to {new_role}.',
#             data={'old_role': old_role, 'new_role': new_role},
#         )
#         return target_user

#     @classmethod
#     def suspend_user(cls, admin_user, target_user: User) -> User:
#         target_user.is_active = False
#         target_user.save(update_fields=['is_active', 'updated_at'])

#         # Revoke Supabase session
#         try:
#             from apps.users.supabase_client import get_supabase_admin_client
#             client = get_supabase_admin_client()
#             if target_user.supabase_uid:
#                 client.auth.admin.update_user_by_id(
#                     str(target_user.supabase_uid), {'ban_duration': 'none'}
#                 )
#         except Exception as exc:
#             logger.warning(f"Supabase suspend failed for {target_user.id}: {exc}")

#         from apps.analytics.services import AuditService
#         AuditService.log(
#             actor=admin_user,
#             action='user.suspended',
#             category='user',
#             resource_type='User',
#             resource_id=target_user.id,
#         )
#         return target_user

#     @classmethod
#     def activate_user(cls, admin_user, target_user: User) -> User:
#         target_user.is_active = True
#         target_user.save(update_fields=['is_active', 'updated_at'])

#         from apps.analytics.services import AuditService
#         AuditService.log(
#             actor=admin_user,
#             action='user.activated',
#             category='user',
#             resource_type='User',
#             resource_id=target_user.id,
#         )
#         return target_user

#     @classmethod
#     def delete_user(cls, admin_user, target_user: User):
#         """Hard delete — removes from Supabase Auth and Django."""
#         if admin_user.role != User.Role.SUPER_ADMIN:
#             raise PermissionError("Only super admins can permanently delete users.")

#         email = target_user.email
#         uid   = target_user.supabase_uid

#         try:
#             from apps.users.supabase_client import get_supabase_admin_client
#             client = get_supabase_admin_client()
#             if uid:
#                 client.auth.admin.delete_user(str(uid))
#         except Exception as exc:
#             logger.warning(f"Supabase delete failed for {target_user.id}: {exc}")

#         from apps.analytics.services import AuditService
#         AuditService.log(
#             actor=admin_user,
#             action='user.deleted',
#             category='user',
#             resource_type='User',
#             resource_id=target_user.id,
#             details={'email': email},
#         )
#         target_user.delete()

#     @staticmethod
#     def _check_role_permission(admin_user, role: str):
#         restricted = UserManagementService.SUPER_ADMIN_ONLY_ROLES
#         if role in restricted and admin_user.role != User.Role.SUPER_ADMIN:
#             raise PermissionError(
#                 f"Only super admins can assign the '{role}' role."
#             )


# ── Email Service ─────────────────────────────────────────────────────────────

class AdminEmailService:

    @classmethod
    def send_to_user(cls, sent_by: User, recipient_id=None, recipient_email: str = '',
                     template_id=None, subject: str = '', body_html: str = '',
                     body_text: str = '', context: dict = None) -> AdminEmailLog:
        """Send a single targeted email."""
        context = context or {}
        recipient = None

        if recipient_id:
            try:
                recipient = User.objects.get(id=recipient_id)
                recipient_email = recipient_email or recipient.email
                # Auto-inject user context
                context.setdefault('first_name', recipient.first_name)
                context.setdefault('email', recipient.email)
                context.setdefault('role', recipient.role)
            except User.DoesNotExist:
                raise ValueError(f"User {recipient_id} not found.")

        subject, body_html, body_text = cls._resolve_content(
            template_id, subject, body_html, body_text, context
        )

        log = AdminEmailLog.objects.create(
            sent_by=sent_by,
            template_id=template_id,
            recipient=recipient,
            recipient_email=recipient_email,
            recipient_role=recipient.role if recipient else '',
            subject=subject,
            body_html=body_html,
            body_text=body_text,
            status=AdminEmailLog.Status.QUEUED,
        )

        from apps.admin_app.tasks import deliver_admin_email
        deliver_admin_email.delay(str(log.id))
        return log

    @classmethod
    def send_bulk(cls, sent_by: User, recipient_role: str = '', recipient_ids: list = None,
                  template_id=None, subject: str = '', body_html: str = '',
                  body_text: str = '', context: dict = None) -> str:
        """Queue a bulk email send. Returns bulk_send_id."""
        context      = context or {}
        bulk_send_id = uuid.uuid4()

        if recipient_role:
            recipients = User.objects.filter(role=recipient_role, is_active=True)
        elif recipient_ids:
            recipients = User.objects.filter(id__in=recipient_ids, is_active=True)
        else:
            raise ValueError("Either recipient_role or recipient_ids is required.")

        logs = []
        for user in recipients:
            user_ctx = {**context, 'first_name': user.first_name, 'email': user.email}
            s, bh, bt = cls._resolve_content(template_id, subject, body_html, body_text, user_ctx)
            logs.append(AdminEmailLog(
                sent_by=sent_by,
                template_id=template_id,
                recipient=user,
                recipient_email=user.email,
                recipient_role=user.role,
                subject=s,
                body_html=bh,
                body_text=bt,
                status=AdminEmailLog.Status.QUEUED,
                bulk_send_id=bulk_send_id,
            ))

        AdminEmailLog.objects.bulk_create(logs)

        from apps.admin_app.tasks import deliver_bulk_email
        deliver_bulk_email.delay(str(bulk_send_id))
        return str(bulk_send_id)

    @classmethod
    def _resolve_content(cls, template_id, subject, body_html, body_text, context):
        if template_id:
            try:
                tmpl = AdminEmailTemplate.objects.get(id=template_id, is_active=True)
                subject   = cls._render(tmpl.subject,   context)
                body_html = cls._render(tmpl.body_html, context)
                body_text = cls._render(tmpl.body_text, context)
            except AdminEmailTemplate.DoesNotExist:
                raise ValueError(f"Email template {template_id} not found.")
        else:
            subject   = cls._render(subject,   context)
            body_html = cls._render(body_html, context)
            body_text = cls._render(body_text, context)
        return subject, body_html, body_text

    @staticmethod
    def _render(template_str: str, context: dict) -> str:
        try:
            return Template(template_str).render(Context(context))
        except Exception:
            return template_str


# ── Admin Chat Service ────────────────────────────────────────────────────────

class AdminChatService:

    @classmethod
    def send_message(cls, sender: User, recipient_id, subject: str = '',
                     content: str = '', priority: str = 'normal') -> AdminChatMessage:
        try:
            recipient = User.objects.get(id=recipient_id)
        except User.DoesNotExist:
            raise ValueError(f"Recipient {recipient_id} not found.")

        # Find or create a ChatRoom for this pair if both are chat-eligible
        chat_room = None
        try:
            from apps.chat.models import ChatRoom
            # Admin is internal, so check if a room exists
            if sender.is_internal and not recipient.is_internal:
                chat_room, _ = ChatRoom.objects.get_or_create(
                    candidate=recipient,
                    recruiter=sender,
                )
            elif recipient.is_internal and not sender.is_internal:
                chat_room, _ = ChatRoom.objects.get_or_create(
                    candidate=sender,
                    recruiter=recipient,
                )
        except Exception:
            pass  # ChatRoom is optional

        msg = AdminChatMessage.objects.create(
            sender=sender,
            recipient=recipient,
            subject=subject,
            content=content,
            priority=priority,
            chat_room=chat_room,
        )

        # If we have a chat room, also persist a ChatMessage for consistency
        if chat_room:
            try:
                from apps.chat.models import ChatMessage
                ChatMessage.objects.create(
                    room=chat_room,
                    sender=sender,
                    content=f"[Admin] {subject + ': ' if subject else ''}{content}",
                )
            except Exception as exc:
                logger.warning(f"Failed to mirror admin chat to ChatRoom: {exc}")

        # Real-time notification
        from apps.notifications.tasks import send_notification
        send_notification.delay(
            user_id=str(recipient.id),
            notification_type='admin_message',
            title=f'Message from Admin{": " + subject if subject else ""}',
            message=content[:200],
            data={
                'message_id': str(msg.id),
                'priority':   priority,
                'sender':     sender.get_full_name(),
            },
        )

        from apps.analytics.services import AuditService
        AuditService.log(
            actor=sender,
            action='admin.chat_sent',
            category='system',
            resource_type='User',
            resource_id=recipient.id,
            details={'priority': priority},
        )
        return msg


# ── Note Service ──────────────────────────────────────────────────────────────

class AdminNoteService:

    @classmethod
    def add_note(cls, author: User, resource_type: str, resource_id: str,
                 content: str, is_pinned: bool = False) -> AdminNote:
        return AdminNote.objects.create(
            author=author,
            resource_type=resource_type,
            resource_id=str(resource_id),
            content=content,
            is_pinned=is_pinned,
        )

    @classmethod
    def get_notes_for(cls, resource_type: str, resource_id: str):
        return AdminNote.objects.filter(
            resource_type=resource_type,
            resource_id=str(resource_id),
        ).select_related('author').order_by('-is_pinned', '-created_at')


# ── System Configuration ──────────────────────────────────────────────────────

class SystemConfigService:

    @classmethod
    def get(cls, key: str, default=None):
        try:
            cfg = SystemConfiguration.objects.get(key=key)
            return cfg.get_typed_value()
        except SystemConfiguration.DoesNotExist:
            return default

    @classmethod
    def set(cls, key: str, value, value_type: str = 'string',
            description: str = '', is_secret: bool = False,
            updated_by: User = None) -> SystemConfiguration:
        import json
        str_value = json.dumps(value) if value_type == 'json' else str(value)
        cfg, _ = SystemConfiguration.objects.update_or_create(
            key=key,
            defaults={
                'value':      str_value,
                'value_type': value_type,
                'description': description,
                'is_secret':  is_secret,
                'updated_by': updated_by,
            }
        )
        return cfg