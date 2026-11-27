# the site's preview server: like `python3 -m http.server`, but every response says no-cache, so the browser checks
# for a fresh copy each time and an edited page or script is never shown from an old cache
import http.server, sys, functools
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()
root, port = sys.argv[1], int(sys.argv[2])
http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(H, directory=root)).serve_forever()
