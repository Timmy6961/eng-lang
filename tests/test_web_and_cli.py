"""Tests for the built-in ENG Web Server and CLI commands."""

from __future__ import annotations

import io
import textwrap
import unittest
import urllib.error
import urllib.request
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path
from tempfile import TemporaryDirectory

from eng.cli import main as cli_main
from eng.interpreter import run_source


class TestWebServerAndCLI(unittest.TestCase):
    def test_web_server_routes_and_dynamic_params(self) -> None:
        src = textwrap.dedent("""\
            start a web server on port 0

            when someone visits "/":
                send back "Home Page"

            when someone visits "/hello/{name}":
                send back "Hello, {name}!"
        """)
        interp = run_source(src, enable_ai=False, start_servers=False)
        self.assertIsNotNone(interp.web_server)
        port = interp.web_server.start_background()
        try:
            with urllib.request.urlopen(f"http://127.0.0.1:{port}/", timeout=5) as resp:
                self.assertEqual(resp.status, 200)
                self.assertEqual(resp.read().decode("utf-8"), "Home Page")

            with urllib.request.urlopen(f"http://127.0.0.1:{port}/hello/Ada", timeout=5) as resp:
                self.assertEqual(resp.status, 200)
                self.assertEqual(resp.read().decode("utf-8"), "Hello, Ada!")

            with self.assertRaises(urllib.error.HTTPError) as err:
                urllib.request.urlopen(f"http://127.0.0.1:{port}/missing", timeout=5)
            self.assertEqual(err.exception.code, 404)
        finally:
            interp.web_server.stop()

    def test_cli_new_check_and_run(self) -> None:
        with TemporaryDirectory() as tmpdir:
            target = Path(tmpdir) / "demo.eng"

            out = io.StringIO()
            with redirect_stdout(out):
                rc = cli_main(["new", str(target)])
            self.assertEqual(rc, 0)
            self.assertTrue(target.exists())

            out = io.StringIO()
            with redirect_stdout(out):
                rc = cli_main(["check", str(target)])
            self.assertEqual(rc, 0)
            self.assertIn("No syntax problems", out.getvalue())

            out = io.StringIO()
            with redirect_stdout(out):
                rc = cli_main([str(target)])
            self.assertEqual(rc, 0)
            self.assertIn("Hello, Friend! Welcome to ENG.", out.getvalue())

    def test_cli_check_invalid_file_no_traceback(self) -> None:
        with TemporaryDirectory() as tmpdir:
            bad = Path(tmpdir) / "bad.eng"
            bad.write_text("blargle flargle 123\n", encoding="utf-8")

            err = io.StringIO()
            with redirect_stderr(err):
                rc = cli_main(["check", str(bad)])
            self.assertEqual(rc, 1)
            self.assertIn("Oops!", err.getvalue())
            self.assertNotIn("Traceback", err.getvalue())


if __name__ == "__main__":
    unittest.main()
