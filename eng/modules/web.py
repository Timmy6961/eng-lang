"""Built-in HTTP client and lightweight Web Server / REST API builder for ENG.

Powered entirely by Python's standard library (`http.server`, `urllib.request`,
`threading`) so web APIs work out-of-the-box with zero `pip install` needed.
"""

from __future__ import annotations

import json
import re
import threading
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Callable, Optional

from eng.errors import EngRuntimeError


def fetch_url(url: str, timeout: float = 15.0) -> Any:
    """Fetch data from a URL and parse JSON automatically when applicable."""
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "ENG-Language/1.0 (+https://eng-lang.local)"},
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw_bytes = resp.read()
            text = raw_bytes.decode("utf-8", errors="replace")
            try:
                return json.loads(text)
            except json.JSONDecodeError:
                return text
    except urllib.error.HTTPError as exc:
        raise EngRuntimeError(
            f'The website "{url}" returned an error (HTTP {exc.code}: {exc.reason}).'
        ) from None
    except urllib.error.URLError as exc:
        raise EngRuntimeError(
            f'Could not connect to "{url}". Check the web address and your internet connection ({exc.reason}).'
        ) from None
    except Exception as exc:
        raise EngRuntimeError(f'Could not fetch data from "{url}": {exc}') from None


def _compile_route_pattern(route: str) -> re.Pattern[str]:
    """Compile a route like `/hello/{name}` into a regex with named groups."""
    normalized = route.strip()
    if not normalized.startswith("/"):
        normalized = "/" + normalized
    if len(normalized) > 1 and normalized.endswith("/"):
        normalized = normalized[:-1]

    parts = normalized.split("/")
    regex_parts: list[str] = []
    for part in parts:
        m = re.fullmatch(r"\{([a-zA-Z_][a-zA-Z0-9_]*)\}", part)
        if m:
            param_name = m.group(1).lower()
            regex_parts.append(f"(?P<{param_name}>[^/]+)")
        else:
            regex_parts.append(re.escape(part))

    pattern = "^" + "/".join(regex_parts) + "/?$"
    return re.compile(pattern)


@dataclass
class _RouteEntry:
    route: str
    pattern: re.Pattern[str]
    handler: Callable[[dict[str, Any]], Any]


class EngWebServer:
    """Lightweight multi-threaded HTTP server for ENG `when someone visits` routes."""

    def __init__(self, port: int = 8080, host: str = "127.0.0.1") -> None:
        self.port = int(port)
        self.host = host
        self._routes: list[_RouteEntry] = []
        self._httpd: Optional[ThreadingHTTPServer] = None
        self._thread: Optional[threading.Thread] = None

    def add_route(self, route: str, handler: Callable[[dict[str, Any]], Any]) -> None:
        self._routes.append(
            _RouteEntry(
                route=route,
                pattern=_compile_route_pattern(route),
                handler=handler,
            )
        )

    def match_route(self, path: str) -> tuple[Optional[_RouteEntry], dict[str, Any]]:
        parsed = urllib.parse.urlsplit(path)
        clean_path = parsed.path or "/"
        query_params = {
            k.lower(): (v[0] if len(v) == 1 else v)
            for k, v in urllib.parse.parse_qs(parsed.query).items()
        }
        for entry in self._routes:
            m = entry.pattern.match(clean_path)
            if m:
                params = dict(query_params)
                for k, v in m.groupdict().items():
                    params[k] = urllib.parse.unquote(v)
                return entry, params
        return None, {}

    def _build_handler_class(self) -> type[BaseHTTPRequestHandler]:
        server_ref = self

        class _EngRequestHandler(BaseHTTPRequestHandler):
            def do_GET(self) -> None:  # noqa: N802
                entry, params = server_ref.match_route(self.path)
                if entry is None:
                    body = f"No route found for {self.path}".encode("utf-8")
                    self.send_response(404)
                    self.send_header("Content-Type", "text/plain; charset=utf-8")
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                    return

                try:
                    result = entry.handler(params)
                except Exception as exc:
                    body = f"Server error: {exc}".encode("utf-8")
                    self.send_response(500)
                    self.send_header("Content-Type", "text/plain; charset=utf-8")
                    self.send_header("Content-Length", str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
                    return

                if isinstance(result, (dict, list)):
                    body = json.dumps(result, ensure_ascii=False).encode("utf-8")
                    content_type = "application/json; charset=utf-8"
                else:
                    text = "" if result is None else str(result)
                    body = text.encode("utf-8")
                    content_type = "text/plain; charset=utf-8"

                self.send_response(200)
                self.send_header("Content-Type", content_type)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
                # Keep terminal output clean and beginner-friendly.
                pass

        return _EngRequestHandler

    def _create_httpd(self) -> ThreadingHTTPServer:
        ThreadingHTTPServer.allow_reuse_address = True
        httpd = ThreadingHTTPServer((self.host, self.port), self._build_handler_class())
        # Update port in case port=0 was passed (OS-assigned ephemeral port)
        self.port = httpd.server_address[1]
        return httpd

    def start_background(self) -> int:
        """Start the web server in a background daemon thread and return the bound port."""
        self._httpd = self._create_httpd()
        self._thread = threading.Thread(target=self._httpd.serve_forever, daemon=True)
        self._thread.start()
        return self.port

    def serve_forever(self, output_fn: Callable[[str], None] = print) -> None:
        """Start the web server and block until interrupted (Ctrl+C)."""
        self._httpd = self._create_httpd()
        output_fn(f"ENG web server running at http://localhost:{self.port} (Press Ctrl+C to stop)")
        try:
            self._httpd.serve_forever()
        except KeyboardInterrupt:
            output_fn("\nWeb server stopped.")
        finally:
            self.stop()

    def stop(self) -> None:
        if self._httpd is not None:
            self._httpd.shutdown()
            self._httpd.server_close()
            self._httpd = None
        if self._thread is not None:
            self._thread.join(timeout=2.0)
            self._thread = None
