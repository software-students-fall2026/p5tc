"""Exercise the local deployment checks without a Docker daemon or sudo."""

import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
RUNBOOK = (ROOT / "docs/production.md").read_text(encoding="utf8")


class RunbookTests(unittest.TestCase):
    """Check operator-facing safeguards without reading any private files."""

    def test_strict_ssh_options(self):
        """All transfer and login commands must use the same strict options."""
        for option in (
            '-i "$HOME/.ssh/p5tc_ed25519"',
            "-o IdentitiesOnly=yes",
            "-o StrictHostKeyChecking=yes",
        ):
            self.assertTrue(option in RUNBOOK, option)
        commands = [
            line for line in RUNBOOK.splitlines() if line.startswith(("scp ", "ssh "))
        ]
        self.assertGreaterEqual(len(commands), 3)
        for line in commands:
            self.assertIn('"${ssh_options[@]}"', line)

    def test_getpass_fails_closed(self):
        """Fallback input must raise before a single credential is requested."""
        guard = 'warnings.simplefilter("error", getpass.GetPassWarning)'
        self.assertTrue(guard in RUNBOOK)
        self.assertLess(RUNBOOK.index(guard), RUNBOOK.index("getpass.getpass("))

    def test_timer_requires_two_successes(self):
        """Simulate failures without invoking systemd or the certificate client."""
        script = ROOT / "deploy/enable-renewal.sh"
        self.assertTrue(script.is_file())
        with tempfile.TemporaryDirectory() as scratch:
            directory = Path(scratch)
            stub = directory / "stub"
            stub.write_text(
                """#!/bin/bash
echo "$*" >> "$TRACE"
if [[ $1 == "$FAIL" ]]; then exit 1; fi
if [[ $1 == show ]]; then echo "$RESULT"; fi
""",
                encoding="utf8",
            )
            stub.chmod(0o700)
            for tool in ("systemctl", "install", "certbot", "systemd-analyze"):
                (directory / tool).symlink_to(stub)
            trace = directory / "calls"
            for fail, result in (
                ("renew", "success"),
                ("start", "success"),
                ("", "failed"),
                ("", "success"),
            ):
                trace.write_text("", encoding="utf8")
                with self.subTest(fail=fail, result=result):
                    process = subprocess.run(
                        ["/bin/bash", script],
                        env={
                            "PATH": scratch,
                            "TRACE": str(trace),
                            "FAIL": fail,
                            "RESULT": result,
                        },
                        check=False,
                    )
                    calls = trace.read_text(encoding="utf8")
                    success = not fail and result == "success"
                    self.assertEqual(process.returncode == 0, success)
                    self.assertEqual("enable --now p5tc-renew.timer" in calls, success)
                    if success:
                        self.assertLess(
                            calls.index("--dry-run"),
                            calls.index("start p5tc-renew.service"),
                        )
                        self.assertLess(
                            calls.index("start p5tc-renew.service"),
                            calls.index("enable --now"),
                        )


class GuardTests(unittest.TestCase):
    """Corrupt the rendered model before the validation step."""

    def setUp(self):
        self.work = Path(tempfile.mkdtemp()).resolve()
        self.addCleanup(shutil.rmtree, self.work)
        stub = self.work / "docker"
        stub.write_text(
            """#!/bin/bash
set -euo pipefail
[[ "$*" == *" config "* ]] || exit 90
if [[ "$*" == *"--format json"* ]]; then
    PATH="$ORIGINAL_PATH" docker "$@" > "$MODEL"
    python3 -I -c '
import json,os,sys
with open(os.environ["MODEL"], encoding="utf8") as f:
    config=json.load(f)
if os.environ["BROKEN"]:
    config["services"]["backend"]["ports"]=[{"host_ip":"0.0.0.0","published":"8000"}]
json.dump(config,sys.stdout)'
else
    PATH="$ORIGINAL_PATH" docker "$@"
fi
""",
            encoding="utf8",
        )
        stub.chmod(0o700)

    def run_check(self, name, broken):
        """Only config rendering reaches the real Docker client."""
        args = ["bash", f"scripts/{name}.sh"]
        if name == "smoke_production":
            args.append("--config-only")
        return subprocess.run(
            args,
            cwd=ROOT,
            env=dict(
                os.environ,
                PATH=f"{self.work}:{os.environ['PATH']}",
                ORIGINAL_PATH=os.environ["PATH"],
                MODEL=str(self.work / "model.json"),
                BROKEN="yes" if broken else "",
                PYTHONOPTIMIZE="2",
            ),
            capture_output=True,
            text=True,
            check=False,
        )

    def test_optimization_cannot_skip_checks(self):
        """Both scripts must reject an exposed backend with optimization set."""
        for name in ("test_production", "smoke_production"):
            with self.subTest(script=name):
                result = self.run_check(name, True)
                self.assertNotEqual(result.returncode, 0, "Unsafe model accepted")
                self.assertIn("AssertionError", result.stderr)

    def test_separate_loopback_listener(self):
        """The bootstrap listener needs the real config, webroot and its own port."""
        result = self.run_check("smoke_production", False)
        self.assertEqual(result.returncode, 0, result.stderr)
        model = json.loads((self.work / "model.json").read_text(encoding="utf8"))
        services = model["services"]
        self.assertIn("bootstrap", services)
        bootstrap = services["bootstrap"]
        self.assertEqual(len(bootstrap["ports"]), 1)
        port = bootstrap["ports"][0]
        self.assertEqual((port["host_ip"], port["target"]), ("127.0.0.1", 80))
        self.assertFalse(port.get("published"))
        mounts = {m["target"]: m for m in bootstrap["volumes"]}
        config = mounts["/etc/nginx/conf.d/default.conf"]
        self.assertEqual(Path(config["source"]), ROOT / "deploy/bootstrap.conf")
        self.assertIn("/var/www/p5tc", mounts)
        self.assertTrue(all(m["read_only"] for m in mounts.values()))
        self.assertIsNone(bootstrap.get("command"))
        self.assertIsNone(bootstrap.get("entrypoint"))
