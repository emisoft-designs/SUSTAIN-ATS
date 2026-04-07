"""
apps/jobs/filters.py
"""
import django_filters
from .models import JobPost


class JobPostFilter(django_filters.FilterSet):
    salary_min_gte = django_filters.NumberFilter(field_name='salary_min', lookup_expr='gte')
    salary_max_lte = django_filters.NumberFilter(field_name='salary_max', lookup_expr='lte')
    deadline_after = django_filters.DateTimeFilter(field_name='deadline', lookup_expr='gte')

    class Meta:
        model  = JobPost
        fields = ['job_type', 'experience_level', 'remote', 'location', 'company_name', 'is_active']