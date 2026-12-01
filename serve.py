#!/usr/bin/env python3
"""
RailFlow static dev server.

Serves THIS repo's root (where index.html, css/, js/, vendor/ live) over HTTP
so the ES-module app loads in a browser. Two things the original README got
wrong and this fixes:

  1. There is NO 'web/' subdirectory - everything is at the repo root, so a
     server rooted at 'web' serves nothing (blank/404 page).
  2. Port 8090 may already be taken (e.g. by a tunnel client on this host), so
     the documented port can fail to bind.

Usage:
    python3 serve.py [--port 8090] [--host 127.0.0.1]

Default binds 127.0.0.1:8090; if 8090 is busy it finds the next free port and
prints the URL. Pass --port 0 to always pick a free port.
"""
import argparse
import http.server
import socketserver

_HERE = __import__('os').path.dirname(__file__) or '.'

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--host', default='127.0.0.1')
    ap.add_argument('--port', type=int, default=8090)
    args = ap.parse_args()

    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **kw):
            super().__init__(*a, directory=_HERE, **kw)
        def log_message(self, fmt, *args):  # quieter logs
            print("[railflow] %s %s" % (self.address_string(), fmt % args))

    last_e = None
    for port in range(args.port, args.port + 50):
        try:
            with socketserver.TCPServer((args.host, port), Handler) as httpd:
                print("\nRailFlow serving %s:%d" % (args.host, port))
                print("Open  http://%s:%d/  (other hosts can use this LAN address)\n" % (args.host, port))
                httpd.serve_forever()
                return
        except OSError as e:
            last_e = e
            continue  # port busy, try next
    print("No free port found near %d: %s" % (args.port, last_e))
    raise SystemExit(1)

if __name__ == '__main__':
    main()