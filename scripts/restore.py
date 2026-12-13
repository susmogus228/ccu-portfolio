"""Restore into an isolated Compose project only. Never overwrite a database."""
import argparse
import subprocess
from pathlib import Path
from backup import sha256
from start import Stack, config, invoke


def restore(path):
    digest=path.with_suffix('.sha256').read_text('ascii').strip()
    if path.suffix!='.dump' or digest!=sha256(path):
        raise SystemExit('Backup checksum mismatch')
    stack=Stack('restore')
    config('restore',empty=True,create=True)
    if stack.container('db') or invoke('docker','volume','ls','-q','--filter',
                                        'label=com.docker.compose.project='+stack.project,capture=True):
        raise SystemExit('An isolated recovery project already exists. Existing data preserved.')
    if stack.local:
        stack.compose('create','db')
        invoke('docker','restart',stack.container('db'),capture=True)
    else:
        stack.compose('up','-d','--wait','db')
    cid=stack.container('db')
    stack.wait(cid)
    with path.open('rb') as data:
        subprocess.run(['docker','exec','-i',cid,'pg_restore','-U','portfolio','-d','portfolio',
                        '--exit-on-error','--single-transaction','--no-owner','--no-acl'],
                       stdin=data,check=True)
    stack.up(empty=True)
    print('Recovery copy is independent. Use the credentials that applied at backup time.')


if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('backup',type=Path)
    restore(p.parse_args().backup.resolve(strict=True))
