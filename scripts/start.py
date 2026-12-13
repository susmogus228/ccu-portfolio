"""CCU Docker launcher. No third-party Python packages on the host."""
from pathlib import Path
import argparse
import json
import os
import secrets
import subprocess
import sys
import time
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT/'work'
WORK.mkdir(exist_ok=True)


def local_mode():
    if os.name!='nt':
        return False
    path=Path(os.getenv('APPDATA',''))/'Docker/settings-store.json'
    try:
        return json.loads(path.read_text(encoding='utf-8-sig')).get('EngineTypeWindows')=='docker-vmm'
    except (OSError,ValueError):
        return False


def invoke(*args, capture=False, stdin=None, timeout=150):
    result=subprocess.run(args,cwd=ROOT,check=True,timeout=timeout,input=stdin,
                          stdout=subprocess.PIPE if capture else None)
    return result.stdout.decode().strip() if capture else None


def private(path):
    if os.name=='nt':
        invoke('icacls',str(path),'/inheritance:r','/grant:r',os.environ['USERNAME']+':F',capture=True)
    else:
        path.chmod(0o600)


def config(mode, empty=False, create=False):
    path = ROOT/'.env' if mode=='main' else WORK/(mode+'.env')
    port = {'main':4173,'qa':4174,'restore':4175}[mode]
    if create and not path.exists():
        project='ccu-portfolio'+('' if mode=='main' else '-'+mode)
        if invoke('docker','volume','ls','-q','--filter','label=com.docker.compose.project='+project,capture=True):
            raise SystemExit('Existing CCU database found. Use the original project folder and its environment file.')
        with path.open('x', encoding='ascii') as output:
            private(path)
            output.write('CCU_PORT='+str(port)+'\nSAMPLES='+str(int(not empty))+'\n')
            keys=['POSTGRES_PASSWORD','DJANGO_SECRET_KEY','APP_DB_PASSWORD']
            if mode=='qa':
                keys+=['ADMIN_PASSWORD','STUDENT_PASSWORD','EMPTY_PASSWORD']
            for key in keys:
                output.write(key+'='+secrets.token_urlsafe(60 if key=='DJANGO_SECRET_KEY' else 24)+'\n')
    values=dict(line.strip().split('=',1) for line in path.read_text(encoding='utf-8-sig').splitlines()
                if '=' in line and not line.startswith('#'))
    if values.get('CCU_PORT')!=str(port):
        raise SystemExit('Unexpected port in '+str(path))
    if create and not values.get('APP_DB_PASSWORD'):
        # Upgrade older local installations without changing the owner secret.
        private(path)
        values['APP_DB_PASSWORD']=secrets.token_urlsafe(32)
        with path.open('a',encoding='ascii') as output:
            output.write('\nAPP_DB_PASSWORD='+values['APP_DB_PASSWORD']+'\n')
    return path,values


def ping(port):
    try:
        with urllib.request.urlopen(f'http://127.0.0.1:{port}/api/health',timeout=5) as r:
            return json.load(r).get('app')=='ccu-portfolio'
    except (ValueError,OSError):
        return False


class Stack:
    def __init__(self,mode,local=None):
        self.mode=mode
        self.local=local_mode() if local is None else local
        self.project='ccu-portfolio'+('' if mode=='main' else '-'+mode)
        self.marker=WORK/(self.project+'.pid')
        self.port={'main':4173,'qa':4174,'restore':4175}[mode]

    def compose(self,*args,**kw):
        path,_=config(self.mode)
        files=['-f','compose.yaml']
        if self.local:
            files.extend(['-f','compose.local.yaml'])
        return invoke('docker','compose','--project-name',self.project,'--env-file',str(path),*files,*args,**kw)

    def container(self,service):
        cid = invoke('docker','ps','-aq','--no-trunc',
                     '--filter','label=com.docker.compose.project='+self.project,
                     '--filter','label=com.docker.compose.service='+service,capture=True)
        if '\n' in cid:
            raise SystemExit('More than one container for '+service)
        return cid

    def status(self,cid):
        return invoke('docker','inspect','--format','{{.State.Status}} {{if .State.Health}}{{.State.Health.Status}}{{end}}',cid,capture=True)

    def wait(self,cid):
        for _ in range(65):
            status=self.status(cid)
            if status=='running healthy':
                return
            if 'unhealthy' in status or 'exited' in status:
                break
            time.sleep(1)
        raise SystemExit('Container did not become healthy: '+cid[:12])

    def relay(self):
        if self.marker.exists():
            self.marker.unlink()
            time.sleep(2)
        flags=getattr(subprocess,'CREATE_NO_WINDOW',0)|getattr(subprocess,'CREATE_NEW_PROCESS_GROUP',0)
        proc=subprocess.Popen([sys.executable,str(ROOT/'scripts/local_http.py'),self.container('web'),
                               str(self.port),str(self.marker)],cwd=ROOT,stdin=subprocess.DEVNULL,
                               stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,
                               creationflags=flags,start_new_session=os.name!='nt',close_fds=True)
        for _ in range(18):
            if proc.poll() is not None:
                raise SystemExit('Loopback port busy or local transport failed')
            if ping(self.port):
                return
            time.sleep(1)
        raise SystemExit('Local transport did not respond')

    def up(self,empty=False, rebuild=True):
        path,values=config(self.mode,empty,create=True)
        build=['--build'] if rebuild else []
        if self.local:
            self.compose('create',*build,timeout=600)
            for service in ('db','setup','web'):
                cid=self.container(service)
                if not self.status(cid).startswith('running '):
                    invoke('docker','restart',cid,capture=True)
                if service=='setup':
                    code=invoke('docker','wait',cid,capture=True)
                    if code!='0':
                        raise SystemExit('Database migration or permission setup failed')
                else:
                    self.wait(cid)
        else:
            self.compose('up','-d','--wait',*build,timeout=600)
        initial=ROOT/'secrets'/'first-login.txt'
        first=not self.compose('exec','-T','db','psql','-U','portfolio','-d','portfolio','-Atc',
                               'SELECT 1 FROM auth_user LIMIT 1',capture=True)
        if first and self.mode=='restore':
            raise SystemExit('Restore the database before starting the recovery copy')
        if first:
            if self.mode=='main':
                initial.parent.mkdir(exist_ok=True)
                if not initial.exists():
                    with initial.open('x', encoding='ascii') as output:
                        private(initial)
                        names=['admin','aliya','new'] if values['SAMPLES']=='1' else ['admin']
                        for name in names:
                            output.write(name+' = '+secrets.token_urlsafe(24)+'\n')
                logins=dict(row.split(' = ',1) for row in initial.read_text('ascii').splitlines())
                values.update(ADMIN_PASSWORD=logins['admin'], STUDENT_PASSWORD=logins.get('aliya'),
                              EMPTY_PASSWORD=logins.get('new'))
            credentials={k:values[k] for k in ('ADMIN_PASSWORD','STUDENT_PASSWORD','EMPTY_PASSWORD','SAMPLES')}
            self.compose('exec','-T','web','python','manage.py','bootstrap',
                         stdin=json.dumps(credentials).encode())
        if self.local:
            self.relay()
        if not ping(self.port):
            raise SystemExit('Application unreachable')
        print(f'CCU http://127.0.0.1:{self.port}/')
        if self.mode=='main' and initial.exists():
            print('Initial credentials:',initial)

    def stop(self):
        self.marker.unlink(missing_ok=True)
        self.compose('stop','-t','10')


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--mode',choices=['main','qa','restore'],default='main')
    parser.add_argument('--empty',action='store_true',help='Initialize without sample students')
    parser.add_argument('--stop',action='store_true')
    parser.add_argument('--no-build',action='store_true')
    opts=parser.add_mutually_exclusive_group()
    opts.add_argument('--local',action='store_true',help='Use Docker Desktop VMM loopback mode')
    opts.add_argument('--native',action='store_true',help='Use normal Compose port publishing')
    args=parser.parse_args()
    stack=Stack(args.mode, True if args.local else False if args.native else None)
    if args.stop:
        stack.stop()
    else:
        stack.up(args.empty,not args.no_build)
