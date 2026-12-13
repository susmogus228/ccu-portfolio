from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [('ccu', '0001_initial')]
    operations = [
        migrations.AddField(
            model_name='student',
            name='code_issued_at',
            field=models.DateTimeField(null=True, blank=True),
        ),
    ]
