"""Test real HTTP sessions against QA only. Secrets never go into reports."""
import json
import secrets
import uuid
from pathlib import Path
from http.cookiejar import CookieJar
from urllib.request import Request, build_opener, HTTPCookieProcessor
from urllib.error import HTTPError
from concurrent.futures import ThreadPoolExecutor

ROOT = Path(__file__).resolve().parents[2]
BASE = 'http://127.0.0.1:4174'
env = dict(line.split('=',1) for line in (ROOT/'work/qa.env').read_text().splitlines() if '=' in line)


class Client:
    def __init__(self):
        self.http = build_opener(HTTPCookieProcessor(CookieJar()))
        self.csrf = self.call('/api/session')['csrf']

    def call(self,path,data=None,status=200,csrf=True):
        headers = {'Accept':'application/json'}
        if data is not None:
            headers['Content-Type']='application/json'
            if csrf:
                headers['X-CSRFToken']=self.csrf
        req = Request(BASE+path,data=None if data is None else json.dumps(data).encode(),headers=headers)
        try:
            r = self.http.open(req,timeout=20)
        except HTTPError as e:
            r=e
        with r:
            assert r.status==status, (req.get_method(),path.split('?')[0][:15],r.status,status)
            buf=r.read()
            return json.loads(buf) if r.headers.get_content_type()=='application/json' else buf

    def login(self,user,pw):
        r=self.call('/api/login',dict(login=user,password=pw))
        self.csrf=r['csrf']
        return r['role']

    def activate(self,user,code):
        r=self.call('/api/activate',dict(login=user,code=code))
        assert r['role']=='student' and r['needsPassword'] is True
        self.csrf=r['csrf']
        assert self.call('/api/session')['needsPassword'] is True
        assert self.state()['needsPassword'] is True

    def set_first_password(self,password):
        r=self.call('/api/password',dict(password=password))
        assert r['role']=='student' and r['needsPassword'] is False
        self.csrf=r['csrf']
        assert self.call('/api/session')['needsPassword'] is False
        assert self.state()['needsPassword'] is False

    def state(self):
        return self.call('/api/state')

    def update(self,state,changes,status=200):
        return self.call('/api/portfolio',dict(revision=state['revision'],
            directoryRevision=state['directoryRevision'],catalogueRevision=state['catalogueRevision'],
            changes=changes),status)


def main():
    admin,one,other,guest=[Client() for _ in range(4)]
    guest.call('/api/state',status=401)
    guest.call('/api/login',{},403,csrf=False)
    guest.call('/assets/kitap.pdf',status=404)
    assert admin.login('admin',env['ADMIN_PASSWORD'])=='admin'
    assert one.login('aliya',env['STUDENT_PASSWORD'])=='student'
    admin.call('/api/portfolio',{},403)
    one.call('/api/students',{},403)
    one.call('/api/audit',status=403)
    one.call('/api/catalogue',{},403)
    one.call('/api/view/new',status=403)
    assert 'students' not in one.state()
    original=admin.state()
    user='user.'+secrets.token_hex(5)
    payload=dict(directoryRevision=original['directoryRevision'],groupId='demo-11',name='Проверка Доступа',login=user)
    result=admin.call('/api/students',payload)
    admin.call('/api/students',payload,409)
    key=result['student']['id']
    other.call('/api/login',dict(login=user,password=result['code']),401)
    other.activate(user,result['code'])
    password='Qa!'+secrets.token_urlsafe(18)
    other.set_first_password(password)
    s=one.state()
    hidden=next(i for i in s['items'] if i['id']=='orbit')['files'][0]['url']
    for client in (guest,other,admin):
        client.call(hidden,status=404)
    assert one.call(hidden)==(ROOT/'frontend/assets/orbit.pdf').read_bytes()
    view=admin.call('/api/view/aliya')
    assert 'group' not in view['person'] and 'share' not in view and 'students' not in view
    assert all(i['public'] for i in view['items'])
    print('Session, CSRF, roles and private file checks passed')
    with_link=one.update(s,{'share':True})
    token=with_link['share']
    url='/api/share/aliya/'+token
    public=guest.call(url)
    assert 'group' not in public['person'] and 'share' not in public
    assert len(public['items'])==4 and all(i['public'] for i in public['items'])
    file=next(i for i in public['items'] if i['id']=='kitap')['files'][0]['url']
    assert guest.call(file)==(ROOT/'frontend/assets/kitap.pdf').read_bytes()
    guest.call(hidden+'?share='+token,status=404)
    guest.call('/api/share/'+key+'/'+token,status=404)
    one.update(with_link,{'share':None})
    guest.call(url,status=404)
    guest.call(file,status=404)
    print('Independent anonymous client, PDF bytes, token scope and revocation passed')
    before=other.state()
    other.update(before,{'profile':{'photo':hidden}},400)
    other.update(before,{'items':[dict(id=str(uuid.uuid4()),type='project',title='A',date='2026-01-01',
                       files=[s['items'][0]['files'][0]])]},400)
    assert other.state()['revision']==before['revision']
    # Both sessions read the same version, only one may commit.
    second=Client()
    second.login(user,password)
    def write(client):
        try:
            client.update(before,{'profile':{'bio':'Правка '+str(id(client))}})
            return 200
        except AssertionError as exc:
            if exc.args[0][2]==409:
                return 409
            raise
    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(write,[other,second]))==[200,409]
    assert other.state()['revision']==before['revision']+1
    reset=admin.call('/api/reset',dict(directoryRevision=admin.state()['directoryRevision'],id=key))
    for old in (other,second):
        old.call('/api/state',status=401)
    other=Client()
    other.call('/api/login',dict(login=user,password=result['code']),401)
    other.call('/api/login',dict(login=user,password=password),401)
    other.activate(user,reset['code'])
    other.call('/api/logout',{})
    other.call('/api/state',status=401)
    # Leaving before choosing a password cannot make the one-use code valid again.
    signed_out=Client()
    signed_out.call('/api/activate',dict(login=user,code=reset['code']),401)
    signed_out.call('/api/password',dict(password=password),401)
    events=admin.call('/api/audit')['events']
    assert any(e['action']=='password.reset' and e['target']==key for e in events)
    assert not any(x in json.dumps(events) for x in (token,reset['code'],result['code']))
    print('Atomic rollback, concurrent updates, reset, logout and audit checks passed')


if __name__=='__main__':
    main()
