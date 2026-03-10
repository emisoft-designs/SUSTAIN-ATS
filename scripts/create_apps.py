#!/usr/bin/env python3
"""
Script to create complete Django app structure for all ATS apps.
"""
import os

# Define all apps
APPS = [
    'users',
    'permissions', 
    'jobs',
    'candidates',
    'applications',
    'ai_interviews',
    'video_sessions',
    'assessments',
    'communications',
    'onboarding',
    'dashboards',
    'integrations',
]

# Base directory
BASE_DIR = '/home/claude/enterprise_ats_backend/apps'

# Files to create for each app
APP_FILES = {
    '__init__.py': '',
    'apps.py': lambda app_name: f'''"""
{app_name.replace('_', ' ').title()} app configuration.
"""
from django.apps import AppConfig


class {app_name.replace('_', '').title()}Config(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.{app_name}'
    verbose_name = '{app_name.replace('_', ' ').title()}'
    
    def ready(self):
        """Import signals when app is ready."""
        try:
            import apps.{app_name}.signals  # noqa
        except ImportError:
            pass
''',
    'models.py': lambda app_name: f'''"""
{app_name.replace('_', ' ').title()} models.
"""
from django.db import models
from core.models import BaseModel

# Add your models here
''',
    'admin.py': lambda app_name: f'''"""
{app_name.replace('_', ' ').title()} admin configuration.
"""
from django.contrib import admin

# Register your models here
''',
    'views.py': lambda app_name: f'''"""
{app_name.replace('_', ' ').title()} views.
"""
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated

# Add your viewsets here
''',
    'serializers.py': lambda app_name: f'''"""
{app_name.replace('_', ' ').title()} serializers.
"""
from rest_framework import serializers

# Add your serializers here
''',
    'urls.py': lambda app_name: f'''"""
{app_name.replace('_', ' ').title()} URL configuration.
"""
from django.urls import path, include
from rest_framework.routers import DefaultRouter

router = DefaultRouter()

# Register viewsets here
# router.register(r'endpoint', ViewSet, basename='endpoint')

urlpatterns = [
    path('', include(router.urls)),
]
''',
    'filters.py': lambda app_name: f'''"""
{app_name.replace('_', ' ').title()} filters.
"""
from django_filters import rest_framework as filters

# Add your filters here
''',
    'permissions.py': lambda app_name: f'''"""
{app_name.replace('_', ' ').title()} permissions.
"""
from rest_framework import permissions

# Add your custom permissions here
''',
    'services.py': lambda app_name: f'''"""
{app_name.replace('_', ' ').title()} business logic services.
"""

# Add your service functions here
''',
    'tasks.py': lambda app_name: f'''"""
{app_name.replace('_', ' ').title()} Celery tasks.
"""
from celery import shared_task

# Add your async tasks here
''',
    'signals.py': lambda app_name: f'''"""
{app_name.replace('_', ' ').title()} signals.
"""
from django.db.models.signals import post_save, pre_save
from django.dispatch import receiver

# Add your signal handlers here
''',
    'tests.py': lambda app_name: f'''"""
{app_name.replace('_', ' ').title()} tests.
"""
from django.test import TestCase
from rest_framework.test import APITestCase

# Add your tests here
''',
}

def create_app_structure(app_name):
    """Create complete structure for a Django app."""
    app_dir = os.path.join(BASE_DIR, app_name)
    os.makedirs(app_dir, exist_ok=True)
    
    # Create migrations directory
    migrations_dir = os.path.join(app_dir, 'migrations')
    os.makedirs(migrations_dir, exist_ok=True)
    
    # Create __init__.py in migrations
    with open(os.path.join(migrations_dir, '__init__.py'), 'w') as f:
        f.write('')
    
    # Create all app files
    for filename, content in APP_FILES.items():
        filepath = os.path.join(app_dir, filename)
        with open(filepath, 'w') as f:
            if callable(content):
                f.write(content(app_name))
            else:
                f.write(content)
    
    print(f"✓ Created app: {app_name}")

if __name__ == '__main__':
    for app in APPS:
        create_app_structure(app)
    print(f"\n✓ Successfully created {len(APPS)} Django apps!")
