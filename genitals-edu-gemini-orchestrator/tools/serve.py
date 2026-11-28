import http.server
import os
import sys

class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache, no-store, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8766
web_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
os.chdir(web_dir)

http.server.ThreadingHTTPServer.allow_reuse_address = True
with http.server.ThreadingHTTPServer(('127.0.0.1', PORT), NoCacheHandler) as httpd:
    print(f"Serving Netter Atlas Edition (Threaded) at http://127.0.0.1:{PORT} from {web_dir}", flush=True)
    httpd.serve_forever()
