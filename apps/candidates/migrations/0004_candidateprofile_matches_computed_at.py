from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('candidates', '0003_candidateprofile_harmonized_cv_url'),
    ]

    operations = [
        migrations.AddField(
            model_name='candidateprofile',
            name='matches_computed_at',
            field=models.DateTimeField(blank=True, null=True),
        ),
    ]
