from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('candidates', '0002_initial'),
    ]

    operations = [
        migrations.AlterUniqueTogether(
            name='candidatelanguage',
            unique_together={('candidate', 'language')},
        ),
    ]
