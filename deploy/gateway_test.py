#!/usr/bin/env python3
"""The edge must pass IAM's permission headers and drop forged ones."""
import os
import shutil
import socket
import subprocess
import tempfile
import threading
import time
import unittest
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
EDGE_KEY = "test-edge-key"
IMAGE = "docker.io/library/caddy:2-alpine"
FORGED = {
    "X-Principal-Tenant": "victim-tenant",
    "X-Principal-Roles": "owner",
    "X-Principal-Perms": "whatsapp.send",
    "X-Principal-Shop-Grants": '{"victim-shop":["whatsapp.send"]}',
    "X-Principal-Assurance": "mfa",
    "X-Edge-Key": "guessed",
    "X-API-Key": "guessed",
    "Authorization": "Bearer guessed",
    "Cookie": "session=guessed",
}


class Iam(BaseHTTPRequestHandler):
    status = 200
    grant = {}

    def do_GET(self):
        self.send_response(Iam.status)
        for name, value in Iam.grant.items():
            self.send_header(name, value)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def log_message(self, *args):
        pass


class Messaging(BaseHTTPRequestHandler):
    received = None

    def do_GET(self):
        Messaging.received = {name.lower(): self.headers.get_all(name) for name in self.headers}
        self.send_response(200)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def log_message(self, *args):
        pass


def free_port():
    with socket.socket() as probe:
        probe.bind(("127.0.0.1", 0))
        return probe.getsockname()[1]


def serve(handler):
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


class EdgeContract:
    config = None

    @classmethod
    def setUpClass(cls):
        cls.iam, cls.messaging = serve(Iam), serve(Messaging)
        cls.port = free_port()
        env = {
            "POS_EDGE_SITE": f"http://localhost:{cls.port}",
            "POS_EDGE_BIND": "127.0.0.1",
            "POS_IAM_UPSTREAM": f"127.0.0.1:{cls.iam.server_port}",
            "POS_MESSAGING_UPSTREAM": f"127.0.0.1:{cls.messaging.server_port}",
            "POS_MESSAGING_EDGE_KEY": EDGE_KEY,
            "CADDY_ADMIN": f"127.0.0.1:{free_port()}",
        }
        cls.work = tempfile.TemporaryDirectory()
        cls.log = open(Path(cls.work.name, "caddy.log"), "w+")
        cls.container = None
        if shutil.which("caddy"):
            command = ["caddy", "run", "--config", str(cls.config), "--adapter", "caddyfile"]
        else:
            cls.engine = shutil.which("podman") or shutil.which("docker")
            cls.container = f"edge-test-{cls.port}"
            copy = Path(cls.work.name, "Caddyfile")
            shutil.copy(cls.config, copy)
            command = [cls.engine, "run", "--rm", "--name", cls.container, "--network", "host",
                       "-v", f"{copy}:/etc/caddy/Caddyfile:ro,Z"]
            for name, value in env.items():
                command += ["-e", f"{name}={value}"]
            command += [IMAGE, "caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
        cls.caddy = subprocess.Popen(command, env={**os.environ, **env}, stdout=cls.log, stderr=cls.log)
        for _ in range(600):
            try:
                socket.create_connection(("127.0.0.1", cls.port), timeout=1).close()
                return
            except OSError:
                if cls.caddy.poll() is not None:
                    break
                time.sleep(0.2)
        cls.log.seek(0)
        output = cls.log.read()
        cls.tearDownClass()
        raise RuntimeError(f"caddy did not start:\n{output}")

    @classmethod
    def tearDownClass(cls):
        if cls.container:
            subprocess.run([cls.engine, "rm", "-f", cls.container], capture_output=True)
        cls.caddy.terminate()
        cls.caddy.wait(timeout=20)
        cls.iam.shutdown()
        cls.messaging.shutdown()
        cls.log.close()
        cls.work.cleanup()

    def setUp(self):
        Iam.status, Iam.grant, Messaging.received = 200, {"X-Principal-Tenant": "real-tenant"}, None

    def send(self):
        request = urllib.request.Request(
            f"http://127.0.0.1:{self.port}/v1/owner/messages",
            headers={**FORGED, "Host": f"localhost:{self.port}"},
        )
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
        try:
            with opener.open(request, timeout=10) as response:
                return response.status
        except urllib.error.HTTPError as error:
            return error.code

    def test_forged_headers_are_dropped(self):
        self.assertEqual(self.send(), 200)
        seen = Messaging.received
        self.assertEqual(seen.get("x-principal-tenant"), ["real-tenant"])
        for name in ("x-principal-roles", "x-principal-perms", "x-principal-shop-grants", "x-principal-assurance",
                     "x-api-key", "authorization", "cookie"):
            self.assertNotIn(name, seen)
        self.assertEqual(seen.get("x-edge-key"), [EDGE_KEY])

    def test_granted_permissions_are_passed(self):
        grants = '{"real-shop":["whatsapp.send"]}'
        Iam.grant = {"X-Principal-Perms": "whatsapp.send", "X-Principal-Shop-Grants": grants}
        self.assertEqual(self.send(), 200)
        self.assertEqual(Messaging.received.get("x-principal-perms"), ["whatsapp.send"])
        self.assertEqual(Messaging.received.get("x-principal-shop-grants"), [grants])

    def test_assurance_comes_only_from_iam(self):
        # The forged request claims "mfa"; IAM says "hardware-key". Only IAM's single value may arrive.
        Iam.grant = {"X-Principal-Assurance": "hardware-key"}
        self.assertEqual(self.send(), 200)
        self.assertEqual(Messaging.received.get("x-principal-assurance"), ["hardware-key"])

    def test_signed_out_never_reaches_messaging(self):
        Iam.status = 401
        self.assertEqual(self.send(), 401)
        self.assertIsNone(Messaging.received)


class PortalEdge(EdgeContract, unittest.TestCase):
    config = ROOT / "portal/deploy/Caddyfile.edge"


class PlatformEdge(EdgeContract, unittest.TestCase):
    config = ROOT / "platform/deploy/Caddyfile.iam"


if __name__ == "__main__":
    unittest.main(verbosity=2)
