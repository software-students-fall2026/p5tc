"""Exercise the forced command with a temporary Phase 2 installation."""

import fcntl
import io
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from deploy import install_release as installer
from deploy import receive
from deploy.tests.test_install_release import NEW, OLD, bundle


class ReceiverTests(unittest.TestCase):
    """Ensure an SSH client can only request a validated update."""

    def setUp(self):
        self.root = Path(tempfile.mkdtemp()).resolve()
        self.addCleanup(shutil.rmtree, self.root)
        self.previous = bundle(self.root / "releases" / OLD, OLD)
        self.active = self.root / "current"
        self.active.symlink_to(self.previous)
        self.request = (
            receive.runtime_hash(self.previous)
            + "\n"
            + (self.previous / "release.conf")
            .read_text(encoding="ascii")
            .replace(OLD, NEW)
        )
        self.calls = self.enterContext(
            patch.object(installer, "run", return_value='{"status":"ready"}')
        )
        self.enterContext(patch("signal.alarm"))
        self.output = io.StringIO()

    def send(self, text):
        """Use only a bounded public metadata request over stdin."""
        receive.receive(self.root, io.StringIO(text), self.output)

    def test_control_channel(self):
        """Subprocess output must never impersonate a freshness check."""
        program = """
import os, sys
from pathlib import Path
from deploy import receive
def simulate(*args):
    os.write(1, b"READY\\n")
    os.write(2, b"dummy diagnostics\\n")
    return '{"status":"ready"}'
receive.installer.run = simulate
receive.serve(Path(sys.argv[1]))
"""
        result = subprocess.run(
            [sys.executable, "-c", program, self.root],
            input=self.request + "ACTIVATE\n",
            text=True,
            capture_output=True,
            check=True,
            timeout=10,
        )
        self.assertEqual(result.stdout, "READY\nOK\n")
        self.assertEqual(result.stderr, "")

    def test_validation(self):
        """Changed templates, extra settings or injected SHAs never start Docker."""
        for text in (
            self.request.replace(NEW, "../payload"),
            self.request.replace("WEB_DIGEST=", "COMPOSE_FILE="),
            self.request.replace("sha256:", "tag:"),
        ):
            with self.assertRaises(ValueError):
                self.send(text + "ACTIVATE\n")
        (self.previous / "compose.production.yaml").write_text(
            "different", encoding="ascii"
        )
        with self.assertRaises(ValueError):
            self.send(self.request + "ACTIVATE\n")
        self.calls.assert_not_called()

    def test_exclusion_and_manual_bootstrap(self):
        """Share the existing installer and renewal lock and require current."""
        with (self.root / "release.lock").open("a", encoding="ascii") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            with self.assertRaises(BlockingIOError):
                self.send(self.request)
        self.active.unlink()
        with self.assertRaises((ValueError, OSError)):
            self.send(self.request)
        self.calls.assert_not_called()

    def test_no_confirmation(self):
        """A stale or interrupted preflight cannot start containers."""
        for reply in ("", "other\n"):
            with self.assertRaises(ValueError):
                self.send(self.request + reply)
            self.assertIn("READY", self.output.getvalue())
            self.assertTrue(any("pull" in c.args for c in self.calls.call_args_list))
            self.assertFalse(any("up" in c.args for c in self.calls.call_args_list))
            self.assertEqual(self.active.resolve(), self.previous)

    def test_failed_probe(self):
        """The existing recovery path restores the previous release."""

        def fail_probe(*args):
            if args[0] == "curl":
                self.calls.side_effect = None
                raise subprocess.CalledProcessError(1, "curl")
            return ""

        self.calls.side_effect = fail_probe
        with self.assertRaises(subprocess.CalledProcessError):
            self.send(self.request + "ACTIVATE\n")
        self.assertEqual(self.active.resolve(), self.previous)
        self.assertEqual(sum("up" in c.args for c in self.calls.call_args_list), 2)
        self.assertNotIn("OK", self.output.getvalue())

    def test_installs_only_reviewed_files(self):
        """Use the existing no-build startup and protected HTTPS probe."""
        self.send(self.request + "ACTIVATE\n")
        self.assertEqual(self.output.getvalue(), "READY\nOK\n")
        self.assertEqual(self.active.resolve(), self.root / "releases" / NEW)
        self.assertEqual(
            receive.runtime_hash(self.active), receive.runtime_hash(self.previous)
        )
        commands = [c.args for c in self.calls.call_args_list]
        self.assertTrue(any("--no-build" in c and "--wait" in c for c in commands))
        self.assertIn("--connect-to", commands[-1])
