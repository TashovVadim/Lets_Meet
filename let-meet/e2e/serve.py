"""Static server for mobile web E2E: serves dist/ with SPA fallback on :8898."""

import os
from functools import partial

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = "/home/z/my-project/let-meet/mobile/dist"


class SPAHandler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        path = path.split("?", 1)[0].split("#", 1)[0]
        candidate = os.path.normpath(os.path.join(ROOT, path.lstrip("/")))
        if os.path.isdir(candidate):
            index = os.path.join(candidate, "index.html")
            if os.path.exists(index):
                return index
        if os.path.exists(candidate):
            return candidate
        return os.path.join(ROOT, "index.html")

    def log_message(self, fmt, *args):
        pass


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8898), partial(SPAHandler)).serve_forever()
