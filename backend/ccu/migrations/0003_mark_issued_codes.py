"""Recognize outstanding pre-upgrade codes without reading or replacing a password."""
from django.db import migrations


def mark_issued_codes(apps, schema_editor):
    db = schema_editor.connection.alias
    Student = apps.get_model('ccu','Student')
    Event = apps.get_model('ccu','AuditEvent')
    # Directory operations use the student UUID. Personal password changes use the auth PK.
    issued, changed = {}, {}
    events = Event.objects.using(db).filter(action__in=[
        'students.created','password.reset','password.changed','student.activated'
    ]).order_by('pk').values_list('action','target','time')
    for action, target, at in events.iterator():
        if action in ('students.created','password.reset'):
            issued[target] = at
        else:
            changed[target] = at
    students = Student.objects.using(db).filter(code_issued_at__isnull=True)
    for key, user_id in students.values_list('pk','user_id').iterator():
        at = issued.get(key)
        last_change = changed.get(str(user_id))
        if at and (not last_change or last_change < at):
            students.filter(pk=key).update(code_issued_at=at)


class Migration(migrations.Migration):
    dependencies = [('ccu', '0002_student_code_issued_at')]
    operations = [migrations.RunPython(mark_issued_codes, migrations.RunPython.noop)]
