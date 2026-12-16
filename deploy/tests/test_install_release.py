"""Exercise manual release failures with dummy files and a simulated engine."""

import fcntl
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from unittest.mock import patch

from deploy import install_release as installer

OLD = "a" * 40
NEW = "b" * 40
IP = "1.1.1.1"


def bundle(path, sha):
    """Create a complete, dummy bundle without any server settings."""
    (path / "deploy").mkdir(parents=True)
    for name in installer.FILES:
        (path / name).write_text(sha, encoding="utf8")
    (path / "release.conf").write_text(
        f"RELEASE_SHA={sha}\nBACKEND_DIGEST=sha256:{'1'*64}\n"
        f"WEB_DIGEST=sha256:{'2'*64}\nPUBLIC_IP={IP}\n",
        encoding="utf8",
    )
    return path


class CommandTests(unittest.TestCase):
    """Check the process boundary without invoking any server programs."""

    def test_clean_environment_and_error_propagation(self):
        """A failed pull must abort, regardless of caller environment."""
        with patch("subprocess.run") as invoke:
            invoke.side_effect = subprocess.CalledProcessError(1, "docker")
            with self.assertRaises(subprocess.CalledProcessError):
                installer.compose(Path("/example"), "pull")
            self.assertTrue(invoke.call_args.kwargs["check"])
            env = invoke.call_args.kwargs["env"]
            self.assertEqual(set(env), {"PATH", "HOME", "COMPOSE_DISABLE_ENV_FILE"})
            self.assertEqual(env["COMPOSE_DISABLE_ENV_FILE"], "1")

    def test_invalid_https_body_fails(self):
        """A successful HTTP status alone cannot authorize activation."""
        with patch("subprocess.run") as invoke:
            invoke.return_value.stdout = '{"status": "unavailable"}'
            with self.assertRaises(RuntimeError):
                installer.start(Path("/example"), IP)
            self.assertIn("--connect-to", invoke.call_args.args[0])


class ReleaseTests(unittest.TestCase):
    """Keep the active directory intact until the replacement is healthy."""

    def setUp(self):
        self.root = Path(tempfile.mkdtemp()).resolve()
        self.addCleanup(shutil.rmtree, self.root)
        self.active = self.root / "current"
        self.previous = bundle(self.root / "releases" / OLD, OLD)
        self.active.symlink_to(self.previous)
        self.source = bundle(self.root / "upload", NEW)
        self.calls = []
        self.failure = ""
        self.enterContext(patch.object(installer, "run", side_effect=self.simulate))

    def simulate(self, *args):
        """Fail exactly once and confirm the pointer stays old during checks."""
        words = [str(arg) for arg in args]
        self.calls.append(words)
        if self.active.is_symlink():
            self.assertEqual(self.active.resolve(), self.previous)
        if self.failure and self.failure in words:
            self.failure = ""
            raise subprocess.CalledProcessError(1, words)
        if words[0] == "curl":
            return '{"status":"ready"}'
        return ""

    def startups(self):
        """Return the selected release directories for each Compose up."""
        return [
            Path(args[args.index("-f") + 1]).parent.name
            for args in self.calls
            if "up" in args
        ]

    def test_copy_failure_leaves_no_partial_release(self):
        """A missing file cannot replace the running release or start Compose."""
        (self.source / "deploy/nginx.conf.template").unlink()
        with self.assertRaises((OSError, ValueError)):
            installer.install_release(self.root, NEW, self.source)
        self.assertEqual(self.active.resolve(), self.previous)
        self.assertFalse((self.root / "releases" / NEW).exists())
        self.assertEqual(self.startups(), [])

    def test_invalid_metadata_rejected(self):
        """Do not accept the wrong SHA or extra environment overrides."""
        metadata = self.source / "release.conf"
        original = metadata.read_text(encoding="utf8")
        for bad in (original.replace(NEW, OLD), original + "BACKEND_ENV_FILE=other\n"):
            metadata.write_text(bad, encoding="utf8")
            with self.assertRaises(ValueError):
                installer.install_release(self.root, NEW, self.source)
        self.assertEqual(self.startups(), [])

    def test_cannot_overwrite_existing_sha(self):
        """Refuse changes to any file in an already installed release."""
        existing = bundle(self.root / "releases" / NEW, NEW)
        (self.source / "compose.production.yaml").write_text("changed", encoding="utf8")
        with self.assertRaisesRegex(ValueError, "overwrite"):
            installer.install_release(self.root, NEW, self.source)
        self.assertEqual(
            (existing / "compose.production.yaml").read_text(encoding="utf8"), NEW
        )
        self.assertEqual(self.calls, [])

    def test_bootstrap_cannot_replace_active_site(self):
        """Do not start a port 80 listener over an existing deployment."""
        with self.assertRaises(ValueError):
            installer.install_release(self.root, NEW, self.source, bootstrap=True)
        self.assertEqual(self.calls, [])

    def test_incomplete_rollback_cannot_become_active(self):
        """A missing renewal file matters even when Compose itself is valid."""
        retained = bundle(self.root / "releases" / NEW, NEW)
        (retained / "deploy/renew.sh").unlink()
        with self.assertRaises((ValueError, OSError)):
            installer.install_release(self.root, NEW)
        self.assertEqual(self.calls, [])

    def test_candidate_app_config_failure_prevents_startup(self):
        """Validate Flask settings before any live container is replaced."""
        self.failure = "backend"
        with self.assertRaises(subprocess.CalledProcessError):
            installer.install_release(self.root, NEW, self.source)
        self.assertEqual(self.startups(), [])
        self.assertEqual(self.active.resolve(), self.previous)

    def test_lock_excludes_a_second_installer(self):
        """A concurrent attempt must fail before any Docker operation."""
        args = ["install_release.py", OLD, "--rollback"]
        with (
            patch.object(installer, "ROOT", self.root),
            patch("sys.argv", args),
            patch("os.umask"),
            (self.root / "release.lock").open("a", encoding="ascii") as lock,
        ):
            fcntl.flock(lock, fcntl.LOCK_EX)
            with self.assertRaises(BlockingIOError):
                installer.main()
            self.assertEqual(self.calls, [])
            fcntl.flock(lock, fcntl.LOCK_UN)
            installer.main()
        self.assertEqual(self.startups(), [OLD])

    def test_preflight_blocks_update_and_rollback(self):
        """Configuration, registry and Nginx errors must never reach up."""
        for source in (self.source, None):
            if source is None:
                bundle(self.root / "releases" / NEW, NEW)
            for failure in ("config", "pull", "backend", "game-client"):
                with self.subTest(install=bool(source), failure=failure):
                    self.failure = failure
                    with self.assertRaises(subprocess.CalledProcessError):
                        installer.install_release(self.root, NEW, source)
                    self.assertEqual(self.startups(), [])
                    self.assertEqual(self.active.resolve(), self.previous)

    def test_up_and_probe_failure_restore_cached_release(self):
        """Both failures require restoration without a second registry pull."""
        for failure in ("up", "curl"):
            with self.subTest(failure=failure):
                self.calls.clear()
                self.failure = failure
                with self.assertRaises(subprocess.CalledProcessError):
                    installer.install_release(self.root, NEW, self.source)
                self.assertEqual(self.startups(), [NEW, OLD])
                self.assertEqual(sum("pull" in args for args in self.calls), 1)
                self.assertEqual(self.active.resolve(), self.previous)

    def test_superseded_during_preflight(self):
        """Withhold activation after slow pulls without touching the live stack."""

        def superseded():
            self.assertTrue(any("pull" in call for call in self.calls))
            raise ValueError("Newer main commit")

        with self.assertRaisesRegex(ValueError, "Newer main"):
            installer.install_release(
                self.root, NEW, self.source, before_activate=superseded
            )
        self.assertEqual(self.startups(), [])
        self.assertEqual(self.active.resolve(), self.previous)

    def test_first_start_failure_cleans_up(self):
        """No previous release exists to restore on the first deployment."""
        self.active.unlink()
        self.failure = "up"
        with self.assertRaises(subprocess.CalledProcessError):
            installer.install_release(self.root, NEW, self.source, bootstrap=True)
        self.assertFalse(self.active.is_symlink())
        self.assertTrue(any("down" in args for args in self.calls))

    def test_switch_only_after_success_and_reuse_for_rollback(self):
        """The previous release stays available for a later rollback."""
        installer.install_release(self.root, NEW, self.source)
        self.assertEqual(self.startups(), [NEW])
        self.assertEqual(self.active.resolve(), self.root / "releases" / NEW)
        self.assertTrue(self.previous.is_dir())
        self.previous = self.active.resolve()
        installer.install_release(self.root, OLD)
        self.assertEqual(self.startups(), [NEW, OLD])
        self.assertEqual(self.active.resolve(), self.root / "releases" / OLD)
