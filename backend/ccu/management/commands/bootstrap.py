import json
import sys
from pathlib import Path

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from ccu.models import Asset, AuditEvent, Catalog, Group, Student, Material
from ccu.programs import BUILTINS
from ccu.content import apply_portfolio


class Command(BaseCommand):
    help = 'Initialize an empty installation from JSON on standard input. Never overwrite existing users.'

    @transaction.atomic
    def handle(self, **options):
        User = get_user_model()
        config = json.load(sys.stdin)
        catalog, _ = Catalog.objects.select_for_update().get_or_create(pk=1, defaults={'types':BUILTINS})
        if User.objects.exists():
            self.stdout.write('Existing installation preserved')
            return
        passwords = [config.get('ADMIN_PASSWORD')]
        if config.get('SAMPLES')=='1':
            passwords += [config.get('STUDENT_PASSWORD'), config.get('EMPTY_PASSWORD')]
        if any(not p or len(p)<16 for p in passwords) or len(set(passwords))!=len(passwords):
            raise CommandError('Missing or duplicate initial passwords')
        admin = User.objects.create_user('admin',password=passwords[0],is_staff=True)
        AuditEvent.objects.create(actor=admin,action='installation.created',target='admin')
        if len(passwords)==1:
            return
        for username, name, level, password in [
            ('aliya','Алия Садыкова',3,passwords[1]),('new','Данияр Омаров',1,passwords[2]),
        ]:
            group = Group.objects.create(id=f'demo-{level}1',name=f'ПО-{level}1',course=level,program_code='06130100')
            user = User.objects.create_user(username,password=password)
            student = Student.objects.create(pk=username,user=user,name=name,group=group)
            if username != 'aliya':
                continue
            apply_portfolio(student,catalog,{'profile':{
                'photo':'demo',
                'bio':'Делаю приложения для учёбы и прогулок по Алматы. В проекте Qala училась сохранять маршруты на телефоне, чтобы карта работала без интернета.',
                'skills':['Веб-разработка','Картография','Дизайн интерфейсов'],
            }},{})
            records = json.loads((Path(__file__).resolve().parents[2]/'samples.json').read_text('utf8'))
            for n, record in enumerate(records):
                key = record['id']
                pdf = (settings.FRONTEND / 'assets' / (key+'.pdf')).read_bytes()
                file = Asset.objects.create(student=student,material_key=key,purpose='file',
                    mime='application/pdf',name=record.pop('documentName'),content=pdf)
                record.update(extra={},files=[{'id':str(file.id),'mime':file.mime,'size':len(pdf),
                    'name':file.name,'url':f'/api/files/{file.id}'}])
                Material.objects.create(student=student,key=key,data=record,position=n)
            student.featured_id='kitap'
            student.save()
        self.stdout.write('Initialized with two sample students')
