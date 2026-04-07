from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('candidates', '0002_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='candidateprofile',
            name='harmonized_cv_url',
            field=models.URLField(blank=True),
        ),
    ]
