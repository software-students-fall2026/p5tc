"""Run the main push gate offline with simulated Actions, Docker and SSH."""

import io
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

from deploy import automate
from deploy.tests.test_install_release import IP, NEW, OLD

REPO = "software-students-fall2026/p5tc"
BACKEND = "sha256:" + "1" * 64
WEB = "sha256:" + "2" * 64
SUCCESS = {"status": "completed", "conclusion": "success"}


class WorkflowTests(unittest.TestCase):
    """Protect the privileged workflow's entry points and job wiring."""

    def test_push_only(self):
        """Keep the dedicated key behind verification on protected main."""
        workflow = Path(".github/workflows/deploy.yml").read_text(encoding="utf8")
        self.assertIn("push:\n    branches: [main]", workflow)
        self.assertNotIn("pull_request", workflow)
        self.assertNotIn("workflow_run", workflow)
        self.assertNotIn("write", workflow)
        for guard in (
            "github.event_name == 'push'",
            "github.ref == 'refs/heads/main'",
            "github.repository == '" + REPO + "'",
            "environment: production",
            "cancel-in-progress: false",
            "persist-credentials: false",
            "actions: read",
            "contents: read",
            "ref: ${{ github.sha }}",
        ):
            self.assertIn(guard, workflow)
        self.assertLess(
            workflow.index("deploy.automate verify"), workflow.index("secrets.")
        )
        self.assertEqual(workflow.count("secrets."), 1)


class DeploymentTests(unittest.TestCase):
    """Use real release.sh and assert that bad evidence never reaches SSH."""

    def setUp(self):
        work = Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, work)
        self.trace = work / "trace"
        self.enterContext(
            patch.dict(
                os.environ,
                {
                    "PATH": f"{work}:{Path(sys.executable).parent}:/usr/bin:/bin",
                    "GITHUB_REPOSITORY": REPO,
                    "GITHUB_EVENT_NAME": "push",
                    "GITHUB_REF": "refs/heads/main",
                    "GITHUB_SHA": NEW,
                    "GH_TOKEN": "dummy-token",
                    "DROPLET_IP": IP,
                    "DEPLOY_HOST_KEY": "ssh-ed25519 AAAAdummy",
                    "DEPLOY_SSH_KEY": "dummy-private",
                    "RUNNER_TEMP": str(work),
                },
                clear=True,
            )
        )
        self.stub(
            work / "docker",
            f"""[[ "$*" == "buildx imagetools inspect tonyyzzz/p5tc-"*":{NEW}" ]]
case "$4" in
    tonyyzzz/p5tc-backend:*) echo "Digest: {BACKEND}" ;;
    tonyyzzz/p5tc-web:*) echo "Digest: {WEB}" ;;
    *) exit 1 ;;
esac""",
        )
        self.stub(
            work / "ssh",
            f"""echo "$*" > "{self.trace}"
for i in 1 2 3 4 5; do read -r line; echo "$line" >> "{self.trace}"; done
echo READY
read -r line
echo "$line" >> "{self.trace}"
echo OK""",
        )
        self.runs = [
            dict(
                SUCCESS,
                id=index,
                run_attempt=2,
                event="push",
                head_branch="main",
                head_sha=NEW,
                path=f".github/workflows/{name}.yml",
                repository={"full_name": REPO},
                head_repository={"full_name": REPO},
            )
            for index, name in enumerate(("backend", "frontend"), 1)
        ]
        self.jobs = [
            dict(
                SUCCESS,
                id=10 * index,
                run_id=index,
                head_sha=NEW,
                steps=[dict(SUCCESS, name=name, number=7)],
            )
            for index, name in enumerate(
                (
                    "Publish backend image to Docker Hub",
                    "Publish verified image to Docker Hub",
                ),
                1,
            )
        ]
        self.logs = [
            f"2026-12-16T12:34:56.1234567Z {NEW}: digest: {digest} size: 123\n"
            f"latest: digest: {digest} size: 123\n"
            for digest in (BACKEND, WEB)
        ]
        self.head = NEW
        self.enterContext(patch("urllib.request.urlopen", side_effect=self.github))
        self.pause = self.enterContext(patch("time.sleep"))

    @staticmethod
    def stub(path, body):
        """Require the credentials to stay out of child environments."""
        path.write_text(
            '#!/bin/bash\nset -eu\n[[ -z "${GH_TOKEN-}${DEPLOY_SSH_KEY-}" ]]\n' + body,
            encoding="utf8",
        )
        path.chmod(0o700)

    def github(self, request, timeout):
        """Respond only to the exact read-only requests expected."""
        self.assertGreater(timeout, 0)
        self.assertEqual(request.get_method(), "GET")
        self.assertEqual(request.get_header("Authorization"), "Bearer dummy-token")
        self.assertNotIn("Authorization", request.headers)
        base = f"https://api.github.com/repos/{REPO}/"
        self.assertTrue(request.full_url.startswith(base))
        path = request.full_url[len(base) :]
        if path == "git/ref/heads/main":
            return io.BytesIO(json.dumps({"object": {"sha": self.head}}).encode())
        for index, name in enumerate(("backend", "frontend")):
            if (
                path
                == f"actions/workflows/{name}.yml/runs?event=push&branch=main&head_sha={NEW}"
            ):
                run = self.runs[index]
                data = {
                    "total_count": int(bool(run)),
                    "workflow_runs": [run] if run else [],
                }
                return io.BytesIO(json.dumps(data).encode())
            if path == f"actions/runs/{index+1}/attempts/2/jobs":
                return io.BytesIO(
                    json.dumps({"total_count": 1, "jobs": [self.jobs[index]]}).encode()
                )
            if path == f"actions/jobs/{(index+1)*10}/steps/7/logs":
                return io.BytesIO(self.logs[index].encode())
        self.fail(path)

    @staticmethod
    def invoke(mode):
        """Exercise the same two commands as Actions."""
        with patch.object(sys, "argv", ["automate", mode]):
            automate.main()

    def test_invalid_context(self):
        """Never rely exclusively on the workflow trigger."""
        for key, value in (
            ("GITHUB_EVENT_NAME", "pull_request"),
            ("GITHUB_REF", "refs/heads/topic"),
            ("GITHUB_REPOSITORY", "fork/p5tc"),
            ("GITHUB_SHA", NEW[:7]),
        ):
            with patch.dict(os.environ, {key: value}), self.assertRaises(ValueError):
                self.invoke("verify")

    def test_bad_run_or_step(self):
        """Reject wrong sources, stale results, cancelled or skipped publishers."""
        for key, value in (
            ("head_sha", OLD),
            ("event", "pull_request"),
            ("head_branch", "other"),
            ("path", ".github/workflows/unrelated.yml"),
            ("path", ".github/workflows/frontend.yml@topic"),
            ("head_repository", {"full_name": "other/p5tc"}),
            ("conclusion", "failure"),
            ("conclusion", "cancelled"),
        ):
            with patch.dict(self.runs[1], {key: value}), self.assertRaises(ValueError):
                self.invoke("verify")
        for item in (self.jobs[0], self.jobs[1]["steps"][0]):
            with patch.dict(item, conclusion="skipped"), self.assertRaises(ValueError):
                self.invoke("verify")
        self.assertFalse(self.trace.exists())

    def test_bounded_wait(self):
        """Missing or incomplete runs eventually fail without deployment."""
        for run in (None, dict(self.runs[0], status="in_progress", conclusion=None)):
            self.runs[0] = run
            with self.assertRaises(TimeoutError):
                self.invoke("verify")
        self.assertTrue(self.pause.called)
        self.assertFalse(self.trace.exists())

    def test_api_error_or_duplicate_run(self):
        """Neither an unavailable API nor ambiguous results can authorize SSH."""
        with patch("urllib.request.urlopen", side_effect=OSError), self.assertRaises(
            OSError
        ):
            self.invoke("verify")
        with patch.object(
            automate, "github", return_value=b'{"total_count": 2}'
        ), self.assertRaises(ValueError):
            self.invoke("verify")
        self.assertFalse(self.trace.exists())

    def test_no_floating_missing_ambiguous_or_retagged_digest(self):
        """Even a valid registry digest must match the exact CI push."""
        good = self.logs[1]
        for log in ("", good.replace(NEW, OLD), good * 2, good.replace(WEB, BACKEND)):
            self.logs[1] = log
            with self.assertRaises((ValueError, subprocess.CalledProcessError)):
                self.invoke("verify")
        self.assertFalse(self.trace.exists())

    def test_changed_main_or_rerun(self):
        """Recheck the selected attempts before opening SSH."""
        self.invoke("verify")
        with patch.dict(self.runs[1], run_attempt=3), self.assertRaises(ValueError):
            self.invoke("deploy")
        self.head = OLD
        with self.assertRaises(ValueError):
            self.invoke("deploy")
        self.assertFalse(self.trace.exists())

    def test_stale_metadata_or_missing_identity(self):
        """Do not send metadata for another commit or trust an unpinned host."""
        self.invoke("verify")
        plan = self.trace.parent / "p5tc-release.json"
        original = plan.read_text(encoding="ascii")
        for key in ("DEPLOY_HOST_KEY", "DEPLOY_SSH_KEY"):
            with patch.dict(os.environ, {key: ""}), self.assertRaises(ValueError):
                self.invoke("deploy")
        plan.write_text(original.replace(NEW, OLD), encoding="ascii")
        with self.assertRaises(ValueError):
            self.invoke("deploy")
        self.assertFalse(self.trace.exists())

    def test_no_remote_confirmation(self):
        """An exit code alone cannot confirm readiness."""
        self.invoke("verify")
        self.stub(
            self.trace.parent / "ssh", "head -n 5 >/dev/null\necho READY\nread -r line"
        )
        with self.assertRaises(RuntimeError):
            self.invoke("deploy")

    def test_stale_during_pull(self):
        """Withhold permission to activate when main moves during preflight."""
        self.invoke("verify")
        original = self.github

        def advance(request, timeout):
            if self.trace.exists():
                self.head = OLD
            return original(request, timeout)

        with patch("urllib.request.urlopen", side_effect=advance), self.assertRaises(
            ValueError
        ):
            self.invoke("deploy")
        self.assertNotIn("ACTIVATE", self.trace.read_text(encoding="utf8"))

    def test_ssh_failure(self):
        """Connection failure must fail the deployment and clean up the key."""
        self.invoke("verify")
        self.stub(self.trace.parent / "ssh", "exit 255")
        with self.assertRaises((RuntimeError, OSError, subprocess.CalledProcessError)):
            self.invoke("deploy")
        self.assertFalse(any(p.is_dir() for p in self.trace.parent.iterdir()))

    def test_success(self):
        """Only public fields cross a strict SSH session after both pushes."""
        self.runs[0]["path"] += "@main"
        self.runs[1]["path"] += "@refs/heads/main"
        self.invoke("verify")
        original = automate.ssh_command

        def inspect(work, ip):
            args = original(work, ip)
            identity = Path(args[args.index("-i") + 1])
            self.assertEqual(identity.stat().st_mode & 0o777, 0o600)
            self.assertEqual(identity.read_text(encoding="ascii"), "dummy-private\n")
            self.assertEqual(
                (work / "known_hosts").read_text(encoding="ascii"),
                f"[{IP}]:2222 ssh-ed25519 AAAAdummy\n",
            )
            return args

        with patch.object(automate, "ssh_command", side_effect=inspect):
            self.invoke("deploy")
        options, fingerprint, *fields = self.trace.read_text(
            encoding="utf8"
        ).splitlines()
        for option in (
            "StrictHostKeyChecking=yes",
            "IdentitiesOnly=yes",
            "BatchMode=yes",
            "UserKnownHostsFile=",
            "GlobalKnownHostsFile=/dev/null",
            f"p5tc-deploy@{IP}",
        ):
            self.assertIn(option, options)
        self.assertNotIn("dummy-private", options)
        self.assertRegex(fingerprint, r"^[0-9a-f]{64}$")
        self.assertEqual(
            fields,
            [
                f"RELEASE_SHA={NEW}",
                f"BACKEND_DIGEST={BACKEND}",
                f"WEB_DIGEST={WEB}",
                f"PUBLIC_IP={IP}",
                "ACTIVATE",
            ],
        )
        self.assertFalse(any(p.is_dir() for p in self.trace.parent.iterdir()))
