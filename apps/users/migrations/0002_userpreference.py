"""
Migration: add UserPreference model
"""
from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('users', '0001_initial'),
    ]

    operations = [
        migrations.CreateModel(
            name='UserPreference',
            fields=[
                ('user', models.OneToOneField(
                    on_delete=django.db.models.deletion.CASCADE,
                    primary_key=True,
                    related_name='preferences',
                    serialize=False,
                    to=settings.AUTH_USER_MODEL,
                )),
                ('theme', models.CharField(
                    choices=[('light', 'Light'), ('dark', 'Dark'), ('system', 'System Default')],
                    default='system',
                    max_length=10,
                )),
                ('language', models.CharField(
                    choices=[
                        ('en', 'English'), ('fr', 'French'), ('de', 'German'),
                        ('es', 'Spanish'), ('pt', 'Portuguese'),
                        ('zh', 'Chinese (Simplified)'), ('ar', 'Arabic'),
                    ],
                    default='en',
                    max_length=5,
                )),
                ('timezone', models.CharField(default='UTC', max_length=50)),
                ('email_frequency', models.CharField(
                    choices=[
                        ('immediately', 'Immediately'), ('daily_digest', 'Daily Digest'),
                        ('weekly_digest', 'Weekly Digest'), ('never', 'Never'),
                    ],
                    default='immediately',
                    max_length=20,
                )),
                ('privacy_settings', models.JSONField(
                    default=dict,
                    help_text=(
                        'Keys: profile_visible (bool), resume_visible (bool), '
                        'show_email (bool), show_phone (bool), allow_recruiter_contact (bool)'
                    ),
                )),
                ('job_alert_preferences', models.JSONField(
                    blank=True,
                    default=dict,
                    help_text=(
                        'Candidate-only. Keys: keywords (list[str]), location (str), '
                        'job_type (str), experience_level (str), min_salary (int), '
                        'alerts_enabled (bool)'
                    ),
                )),
                ('dashboard_layout', models.JSONField(blank=True, default=dict)),
                ('updated_at', models.DateTimeField(auto_now=True)),
            ],
            options={
                'verbose_name': 'User Preference',
                'db_table': 'user_preferences',
            },
        ),
    ]
