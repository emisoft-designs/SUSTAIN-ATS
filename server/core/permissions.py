"""
apps/core/permissions.py — Shared role-based permission classes
"""
from rest_framework import permissions


class IsRecruiter(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'recruiter'


class IsCandidate(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'candidate'


class IsInterviewer(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'interviewer'


class IsAdminUser(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role in ('super_admin', 'admin')


class IsInternalStaff(permissions.BasePermission):
    """Admin, Recruiter, Interviewer, Board"""
    INTERNAL_ROLES = ('super_admin', 'admin', 'recruiter', 'interviewer', 'board')

    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role in self.INTERNAL_ROLES


class IsBoardMember(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role == 'board'


class IsRecruiterOrAdmin(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user.is_authenticated and request.user.role in ('recruiter', 'admin', 'super_admin')


# class IsOwnerOrAdmin(permissions.BasePermission):
#     """Object-level: owner or admin."""
#     def has_object_permission(self, request, view, obj):
#         if request.user.role in ('admin', 'super_admin'):
#             return True
#         owner = getattr(obj, 'user', getattr(obj, 'candidate', None))
#         return owner == request.user

class IsOwnerOrAdmin(permissions.BasePermission):
    """Object-level: owner or admin."""
    def has_object_permission(self, request, view, obj):
        if request.user.role in ('admin', 'super_admin'):
            return True
        # Resolve owner from common FK patterns — normalise to Account instance
        owner = getattr(obj, 'user', None)
        if owner is None: # 'candidate' FK points to a CandidateProfile, not Account directly
            candidate_profile = getattr(obj, 'candidate', None)
            owner = getattr(candidate_profile, 'user', None)
        return owner is not None and owner == request.user

class ReadOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.method in permissions.SAFE_METHODS


class IsApplicationJobOwner(permissions.BasePermission):
    """
    Object-level permission for Application objects.

    Rules:
    • Admins / super_admins — unrestricted access.
    • Recruiters — may only access applications whose job.recruiter == request.user.
    • All other authenticated roles (interviewer, board, etc.) — read-only on
      applications for jobs they are assigned to (currently unrestricted; extend
      as needed when interviewer assignment is modelled).
    • Candidates — may only access their own applications (enforced separately in
      get_queryset; this class is for internal staff actions).

    Usage: add as a *secondary* permission alongside IsAuthenticated / IsInternalStaff.
    It is called via `self.check_object_permissions(request, obj)` after the primary
    permission has already confirmed the user is authenticated internal staff.
    """

    message = "You do not have permission to access this application."

    def has_permission(self, request, view):
        # Defer to has_object_permission; always pass view-level check here
        return request.user and request.user.is_authenticated

    def has_object_permission(self, request, view, obj):
        user = request.user

        # Admins have full visibility
        if user.role in ('admin', 'super_admin'):
            return True

        # Recruiters: only their own jobs
        if user.role == 'recruiter':
            # obj is an Application; job.recruiter is the User who posted it
            return obj.job.recruiter_id == user.id

        # Other internal staff (interviewer, board): read-only is fine,
        # write actions are blocked by their primary permission class.
        return request.method in permissions.SAFE_METHODS