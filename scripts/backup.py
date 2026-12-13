"""Create a private, checksummed pg_dump archive including all attachment data."""
import argparse
import hashlib
import subprocess
from datetime import datetime, timezone
from start import ROOT, Stack, private


def sha256(path):
    h=hashlib.sha256()
    with path.open('rb') as src:
        for part in iter(lambda:src.read(1024*1024),b''):
            h.update(part)
    return h.hexdigest()


def save(mode):
    stack=Stack(mode)
    cid=stack.container('db')
    if not cid:
        raise SystemExit('Start the installation first')
    folder=ROOT/'backups'
    folder.mkdir(exist_ok=True)
    path=folder/(mode+'-'+datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')+'.dump')
    with path.open('xb') as out:
        private(path)
        subprocess.run(['docker','exec',cid,'pg_dump','-U','portfolio','-d','portfolio',
                        '--format=custom','--no-owner','--no-acl','--exclude-table-data=django_session',
                        '--exclude-table-data=ccu_attempt'],check=True,stdout=out)
    with path.open('rb') as source:
        subprocess.run(['docker','exec','-i',cid,'pg_restore','-l'],stdin=source,check=True,
                       stdout=subprocess.DEVNULL)
    path.with_suffix('.sha256').write_text(sha256(path)+'\n',encoding='ascii')
    print(path)
    return path


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--mode',choices=['main','qa','restore'],default='main')
    save(p.parse_args().mode)
