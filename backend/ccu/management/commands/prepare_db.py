"""Run with the database owner in the short-lived setup container only."""
import os

from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction
from psycopg import sql


class Command(BaseCommand):
    help = 'Apply migrations, then provision the restricted web role.'

    def handle(self, **options):
        password = os.environ.get('APP_DB_PASSWORD', '')
        if (connection.settings_dict['USER'] != 'portfolio' or len(password) < 24
                or password == connection.settings_dict['PASSWORD']):
            raise CommandError('Separate database owner and application credentials required')
        call_command('makemigrations', check_changes=True, dry_run=True, interactive=False, verbosity=0)
        call_command('migrate', interactive=False, verbosity=0)
        with transaction.atomic(), connection.cursor() as cursor:
            # Generate a SCRAM verifier locally. Never send a plaintext password as SQL.
            verifier = connection.connection.pgconn.encrypt_password(
                password.encode(), b'ccu_web', b'scram-sha-256').decode()
            cursor.execute("SELECT 1 FROM pg_roles WHERE rolname='ccu_web'")
            if not cursor.fetchone():
                cursor.execute('CREATE ROLE ccu_web')
            cursor.execute(sql.SQL(
                'ALTER ROLE ccu_web LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE '
                'NOREPLICATION NOBYPASSRLS NOINHERIT PASSWORD {}'
            ).format(sql.Literal(verifier)))
            cursor.execute('REVOKE CREATE ON SCHEMA public FROM PUBLIC, ccu_web')
            cursor.execute('GRANT USAGE ON SCHEMA public TO ccu_web')
            cursor.execute('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ccu_web')
            cursor.execute('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM ccu_web')
            cursor.execute('''
                GRANT SELECT, INSERT, UPDATE, DELETE ON
                    auth_user, ccu_student, ccu_material, ccu_asset, ccu_attempt, django_session
                TO ccu_web
            ''')
            cursor.execute('GRANT SELECT, INSERT, UPDATE ON ccu_catalog, ccu_group TO ccu_web')
            cursor.execute('GRANT SELECT, DELETE ON auth_user_groups, auth_user_user_permissions TO ccu_web')
            # Django nulls the actor of earlier audit entries on account deletion.
            cursor.execute('GRANT SELECT, INSERT, UPDATE (actor_id) ON ccu_auditevent TO ccu_web')
            cursor.execute('''
                GRANT USAGE ON SEQUENCE auth_user_id_seq, ccu_auditevent_id_seq,
                    ccu_catalog_id_seq, ccu_material_id_seq TO ccu_web
            ''')
        self.stdout.write('Database schema and web permissions ready')
