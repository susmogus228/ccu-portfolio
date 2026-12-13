"""Authorization regression. Only the local QA project and new synthetic students."""
import base64
import json
import secrets
import subprocess
import uuid
from concurrent.futures import ThreadPoolExecutor
from urllib.request import urlopen

from api import BASE, ROOT, Client, env


def qa_sql(statement):
    return subprocess.check_output([
        'docker','exec','-i','ccu-portfolio-qa-db-1','psql','-qAtX',
        '-U','portfolio','-d','portfolio','-v','ON_ERROR_STOP=1'
    ],input=statement.encode()).decode().strip()


def infrastructure():
    assert BASE == 'http://127.0.0.1:4174'
    # Inspect only host bindings, never print container environments or credentials.
    mapping = subprocess.check_output([
        'docker','inspect','--format','{{json .NetworkSettings.Ports}}','ccu-portfolio-qa-db-1'
    ])
    assert not any(json.loads(mapping).values())
    subprocess.run(['docker','exec','ccu-portfolio-qa-web-1','python','manage.py','shell',
                    '--verbosity','0','-c',"""
import os
from django.db import connection
assert 'POSTGRES_PASSWORD' not in os.environ and 'APP_DB_PASSWORD' not in os.environ
with connection.cursor() as c:
    c.execute('''SELECT current_user, rolsuper, rolcreatedb, rolcreaterole, rolbypassrls,
        has_schema_privilege(current_user,'public','CREATE'),
        has_table_privilege(current_user,'django_migrations','SELECT'),
        has_table_privilege(current_user,'ccu_auditevent','DELETE')
        FROM pg_roles WHERE rolname=current_user''')
    assert c.fetchone()==('ccu_web',False,False,False,False,False,False,False)
"""],check=True)
    with urlopen(BASE+'/api/session',timeout=10) as response:
        assert 'no-store' in response.headers['Cache-Control']
        assert response.headers['Cross-Origin-Resource-Policy']=='same-origin'
        assert response.headers['Referrer-Policy']=='no-referrer'
        assert response.headers['X-Frame-Options']=='DENY'
        assert "frame-ancestors 'none'" in response.headers['Content-Security-Policy']
        assert 'HttpOnly' in response.headers['Set-Cookie']
    print('Database port, runtime privileges and HTTP privacy headers passed')


def main():
    infrastructure()
    admin, guest, other, student = [Client() for _ in range(4)]
    admin.login('admin',env['ADMIN_PASSWORD'])
    other.login('aliya',env['STUDENT_PASSWORD'])
    for client in (guest,other):
        for path in ['/.env','/secrets/first-login.txt','/compose.yaml','/backups/',
                     '/backend/ccu/settings.py','/assets/kitap.pdf','/js/samples.json','/work/qa.env']:
            result=client.call(path,status=404)
            assert set(result)=={'code','error'}
        for path in ('delete','students','groups','reset','catalogue'):
            client.call('/api/'+path,{},status=401 if client is guest else 403)
        for path in ('audit','view/new','usage/project'):
            client.call('/api/'+path,status=401 if client is guest else 403)
    # Failures are identical for a non-existent username and an incorrect password.
    def rejected(login):
        return guest.call('/api/login',dict(login=login,password=secrets.token_urlsafe(16)),401)
    assert rejected('absent_'+secrets.token_hex(5)) == rejected('aliya')
    initial=admin.state()
    login='qa_privacy_'+secrets.token_hex(8)
    payload=dict(directoryRevision=initial['directoryRevision'],groupId='demo-11',
                 login=login,name='Проверка Приватности')
    created=admin.call('/api/students',payload)
    key=str(uuid.UUID(created['student']['id']))
    assert all(u['id']!=key and u['login']!=login for u in initial['students'])
    assert login not in json.dumps(other.state())
    assert not {'groups','students','login'}.intersection(other.state())
    form=dict(id=key,confirmation=login,directoryRevision=created['state']['directoryRevision'])
    admin.call('/api/delete',form,403,csrf=False)
    admin.call('/api/delete',form|{'id':'admin','confirmation':'admin'},404)
    admin.call('/api/delete',form|{'confirmation':login+' '},400)
    admin.call('/api/delete',form|{'directoryRevision':initial['directoryRevision']},409)
    student.call('/api/login',dict(login=login,password=created['code']),401)
    new_password=secrets.token_urlsafe(20)
    activation=dict(login=login,code=created['code'])
    student.call('/api/activate',activation|{'password':new_password},400)
    assert student.call('/api/session')['role'] is None
    qa_sql(f"UPDATE ccu_student SET code_issued_at=now()-interval '8 days' WHERE id='{key}'")
    student.call('/api/activate',activation,401)
    renewed=admin.call('/api/reset',dict(id=key,directoryRevision=form['directoryRevision']))
    activation['code']=renewed['code']
    form['directoryRevision']=renewed['state']['directoryRevision']
    def activate_once(client):
        try:
            client.activate(login,activation['code'])
        except AssertionError as err:
            if err.args == (('POST','/api/activate',401,200),):
                assert client.call('/api/session')['role'] is None
                return None
            raise
        return client

    with ThreadPoolExecutor(max_workers=2) as pool:
        winners=[c for c in pool.map(activate_once,[Client(),Client()]) if c is not None]
    assert len(winners)==1
    active=winners[0]
    guest.call('/api/activate',activation,401)
    guest.call('/api/password',dict(password=new_password),401)
    # A code-only session is a complete student session, including profile edits.
    state=active.state()
    assert state['user']==key and state['role']=='student' and 'students' not in state
    changed=active.update(state,{'profile':{'bio':'Проверка первого входа'}})
    assert changed['profile']['bio']=='Проверка первого входа' and changed['needsPassword'] is True
    active.call('/api/password',dict(password=new_password),403,csrf=False)
    active.call('/api/password',dict(password='short'),400)
    active.call('/api/password',dict(password=activation['code']),400)
    active.call('/api/password',dict(current=activation['code'],password=new_password),400)
    assert active.state()['needsPassword'] is True
    active.set_first_password(new_password)
    guest.call('/api/activate',activation|{'code':new_password},401)
    student.login(login,new_password)
    assert student.state()['profile']['bio']=='Проверка первого входа'
    previous=Client()
    previous.login(login,new_password)
    password=secrets.token_urlsafe(24)
    student.call('/api/password',dict(password=password),400)
    student.call('/api/password',dict(current=new_password,password=new_password),400)
    student.call('/api/password',dict(current=new_password,password='short'),400)
    rotation=student.call('/api/password',dict(current=new_password,password=password))
    student.csrf=rotation['csrf']
    assert rotation['needsPassword'] is False and student.state()['needsPassword'] is False
    for stale in (previous,active):
        stale.call('/api/state',status=401)
    print('Private paths, roles, CSRF, expired code, concurrent activation and password rotation passed')
    image=(ROOT/'frontend/assets/crest.png').read_bytes()
    photo='data:image/png;base64,'+base64.b64encode(image).decode()
    material=dict(id=str(uuid.uuid4()),type='project',title='Скрытый учебный проект',
                  date='2026-01-01',files=[],public=False)
    own=student.update(student.state(),dict(profile={'photo':photo},items=[material],share=True))
    asset=own['profile']['photo']
    other.call(asset,status=404)
    guest.call(asset,status=404)
    url='/api/share/'+key+'/'+own['share']
    shared=guest.call(url)
    assert not shared['items'] and 'group' not in shared['person'] and login not in json.dumps(shared)
    assert 'needsPassword' not in shared
    shared_file=shared['profile']['photo']
    assert guest.call(shared_file)==image
    student.call('/api/delete',form,403)
    result=admin.call('/api/delete',form)
    assert not any(u['id']==key for u in result['state']['students'])
    assert result['state']['groups']==initial['groups']
    student.call('/api/state',status=401)
    guest.call(url,status=404)
    guest.call(shared_file,status=404)
    admin.call('/api/view/'+key,status=404)
    admin.call('/api/delete',form,409)
    previous=Client()
    previous.call('/api/login',dict(login=login,password=password),401)
    assert qa_sql(f"""
        SELECT (SELECT COUNT(*) FROM ccu_student WHERE id='{key}')
             + (SELECT COUNT(*) FROM auth_user WHERE username='{login}')
             + (SELECT COUNT(*) FROM ccu_asset WHERE student_id='{key}')
             + (SELECT COUNT(*) FROM ccu_material WHERE student_id='{key}')
    """)=='0'
    audit=admin.call('/api/audit')['events']
    assert any(e['target']==key and e['action']=='student.deleted' for e in audit)
    assert not any(s in json.dumps(audit) for s in (login,password,new_password,own['share'],renewed['code']))
    # A reused username must never revive old sessions or data.
    replacement=admin.call('/api/students',payload|{'directoryRevision':result['state']['directoryRevision']})
    new_key=str(uuid.UUID(replacement['student']['id']))
    assert new_key!=key
    student.call('/api/state',status=401)
    admin.call('/api/delete',dict(id=new_key,confirmation=login,
                                  directoryRevision=replacement['state']['directoryRevision']))
    print('Student deletion, files, materials, session, link, audit and username reuse passed')


if __name__=='__main__':
    main()
