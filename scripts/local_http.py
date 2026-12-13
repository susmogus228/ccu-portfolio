"""Loopback only. Reuse up to four Docker exec channels to the CCU web process."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from queue import LifoQueue, Empty
import json
import os
import subprocess
import sys
import threading
from pathlib import Path

pool = LifoQueue(4)
for _ in range(4):
    pool.put(None)

container, port, marker = sys.argv[1:]
keep = {'host','content-type','accept','cookie','x-csrftoken','origin','referer','user-agent','accept-language'}


def start_worker():
    return subprocess.Popen(
        ['docker','exec','-i',container,'python','local_http.py'],
        stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,
        creationflags=getattr(subprocess,'CREATE_NO_WINDOW',0),
    )


class Handler(BaseHTTPRequestHandler):
    protocol_version='HTTP/1.1'

    def version_string(self):
        return 'CCU'

    def log_message(self,*args):
        pass

    def handle_app(self):
        self.connection.settimeout(90)
        length = self.headers.get('Content-Length','0')
        limit={'/api/portfolio':80*1024*1024,'/api/catalogue':40*1024*1024}.get(self.path.partition('?')[0],16*1024)
        if not length.isdigit() or len(length)>10 or int(length)>limit:
            return self.send_error(413)
        if ('Transfer-Encoding' in self.headers or len(self.headers.get_all('Content-Length',[]))>1
                or not self.path.startswith('/') or self.headers.get('Host') not in
                (f'127.0.0.1:{port}',f'localhost:{port}')):
            return self.send_error(400)
        size=int(length)
        payload=self.rfile.read(size)
        if len(payload)!=size:
            return self.send_error(400)
        try:
            worker=pool.get(timeout=30)
        except Empty:
            return self.send_error(503)
        try:
            if not worker or worker.poll() is not None:
                worker=start_worker()
            headers={k:v for k,v in self.headers.items() if k.lower() in keep}
            worker.stdin.write(json.dumps([self.command,self.path,headers,size]).encode()+b'\n')
            worker.stdin.write(payload)
            worker.stdin.flush()
            status, fields, count=json.loads(worker.stdout.readline())
            data=worker.stdout.read(count)
            if len(data)!=count:
                raise OSError('incomplete app response')
        except (ValueError,OSError):
            if worker:
                worker.kill()
            worker=None
            return self.send_error(502)
        finally:
            pool.put(worker)
        self.send_response_only(status)
        for k, v in fields:
            if k.lower() not in ('connection','transfer-encoding','content-length','server'):
                self.send_header(k,v)
        self.send_header('Content-Length',str(count))
        self.end_headers()
        if self.command!='HEAD':
            self.wfile.write(data)

    do_HEAD=do_GET=do_POST=handle_app


class Server(ThreadingHTTPServer):
    daemon_threads=True
    request_queue_size=32

    def handle_error(self,request,address):
        pass


def watch(server):
    path=Path(marker)
    while path.is_file() and path.read_text().strip()==str(os.getpid()):
        threading.Event().wait(1)
    server.shutdown()


with Server(('127.0.0.1',int(port)),Handler) as server:
    Path(marker).write_text(str(os.getpid()))
    threading.Thread(target=watch,args=(server,),daemon=True).start()
    server.serve_forever()
