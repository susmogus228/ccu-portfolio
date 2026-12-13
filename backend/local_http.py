"""Fixed-destination HTTP transport for Docker Desktop VMM on Windows."""
from http.client import HTTPConnection
import json
import sys


def main():
    src, dst = sys.stdin.buffer, sys.stdout.buffer
    while line := src.readline():
        method, path, headers, size = json.loads(line)
        if method not in ('GET','HEAD','POST') or not path.startswith('/') or size > 80*1024*1024:
            return
        body = src.read(size)
        if len(body)!=size:
            return
        app = HTTPConnection('127.0.0.1',8000,timeout=90)
        try:
            app.request(method,path,body=body,headers=headers)
            result = app.getresponse()
            data = result.read()
            dst.write(json.dumps([result.status,result.getheaders(),len(data)]).encode()+b'\n')
            dst.write(data)
            dst.flush()
        finally:
            app.close()


if __name__ == '__main__':
    main()
