"""Integration tests for a running TubeHaus deployment (docker compose up -d).

They check the live instance over HTTP: the server's health (with WARP), the pages
Caddy serves, its static assets and the sign-in gate, plus the compose stack itself.
Point them at your instance with TUBEHAUS_TEST_URL:

    TUBEHAUS_TEST_URL=http://127.0.0.1:8080 python3 -m unittest tests.test_integration_deploy

Without a running instance they skip, so `python3 -m unittest discover -s tests`
stays green on a checkout alone.
"""
import json
import os
import shutil
import subprocess
import unittest
import urllib.error
import urllib.request

BASE = os.environ.get("TUBEHAUS_TEST_URL", "http://127.0.0.1:8080").rstrip("/")


def _get(path, accept=None, timeout=10):
    req = urllib.request.Request(BASE + path)
    if accept:
        req.add_header("Accept", accept)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, e.read()


def _instance_up():
    try:
        status, _ = _get("/api/p/health", timeout=5)
        return status == 200
    except Exception:
        return False


@unittest.skipUnless(_instance_up(), f"no TubeHaus instance at {BASE} (docker compose up -d first)")
class RunningInstance(unittest.TestCase):
    """what a visitor's browser goes through: Caddy in front, the TubeHaus server behind it"""

    def test_health(self):
        status, body = _get("/api/p/health")
        self.assertEqual(status, 200)
        health = json.loads(body)
        self.assertTrue(health["ok"])
        self.assertTrue(health["warp_proxy"], "WARP proxy is off: YouTube asks would go direct")

    def test_pages(self):
        # Caddy serves the app for HTML requests (its @page matcher); without Accept they are proxied and 404
        for path in ["/", "/login", "/signup"]:
            status, body = _get(path, accept="text/html")
            self.assertEqual(status, 200, path)
            self.assertIn(b"<title>", body, path)

    def test_robots(self):
        status, body = _get("/robots.txt")
        self.assertEqual(status, 200)
        self.assertIn(b"Disallow: /", body)

    def test_static_assets(self):
        for path in ["/y/app.css", "/y/icon.svg", "/y/manifest.webmanifest"]:
            status, body = _get(path)
            self.assertEqual(status, 200, path)
            self.assertTrue(body, path)

    def test_auth_gate(self):
        # the check Caddy asks before letting a visitor in: it answers, account required or not
        status, _ = _get("/api/p/auth/check")
        self.assertIn(status, (200, 204, 401))


class Containers(unittest.TestCase):
    """the compose stack itself: every service running, the server passing its healthcheck"""

    @unittest.skipUnless(shutil.which("docker"), "docker is not installed")
    def test_compose_stack(self):
        repo = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        try:
            out = subprocess.run(["docker", "compose", "ps", "--format", "json"],
                                 cwd=repo, capture_output=True, text=True, timeout=30).stdout
        except (subprocess.TimeoutExpired, OSError):
            self.skipTest("docker did not answer in time")
        states = [json.loads(line) for line in out.splitlines() if line.strip()]
        if not states:
            self.skipTest("no containers: docker compose up -d first")
        for s in states:
            self.assertEqual(s["State"], "running", f"{s['Service']} is not running")
        server = [s for s in states if s["Service"] == "tubehaus"]
        self.assertTrue(server, "the tubehaus service is missing")
        self.assertEqual(server[0]["Health"], "healthy", "the server did not pass its healthcheck")


if __name__ == "__main__":
    unittest.main()