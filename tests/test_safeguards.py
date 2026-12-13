"""Check the safeguards without executing sample Git operations."""

import json
import shlex
import subprocess
import tempfile
import unittest
from contextlib import ExitStack
from itertools import permutations
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CHECK = ["codex", "execpolicy", "check", "-r", ROOT / ".codex/rules/course.rules", "--"]
GUARD = ["python3", "-I", ROOT / ".codex/git_guard.py"]


class Safeguards(unittest.TestCase):
    """Run from a trusted clone with the Codex CLI installed."""

    @classmethod
    def setUpClass(cls):
        """Test permitted commands on a feature branch regardless of the real HEAD."""
        stack = ExitStack()
        cls.addClassCleanup(stack.close)
        cls.repo = stack.enter_context(tempfile.TemporaryDirectory())
        subprocess.run(["git", "init", "-q", "-b", "topic"], cwd=cls.repo, check=True)

    def test_rules(self):
        """Check the strictest matching decision, including commit exceptions."""
        cases = {
            "forbidden": (
                "git rebase -i --onto main base topic",
                "git pull origin main --rebase",
                "git push origin topic --force",
                "git push -f origin topic",
                "git push origin --force-with-lease=topic:abc topic",
                "git push origin +HEAD:main",
                "git -C project rebase main",
                "git -c color.ui=false push origin topic -f",
                "git --git-dir .git --work-tree . rebase main",
                "git --no-pager push origin topic --force-with-lease",
                "git --no-optional-locks rebase --continue",
                "git branch -M topic new-topic",
                "git branch -D topic",
                "git --no-pager switch -C topic",
                "git commit --amend",
                "git commit --no-verify",
                "git --no-pager commit --amend",
                "git --no-optional-locks commit --no-verify",
                "git merge --no-verify topic",
            ),
            "prompt": ("git commit -m test", "git --no-pager commit -m test"),
            None: ("git status", "git diff --stat", "git log --oneline"),
        }
        for expected, commands in cases.items():
            for command in commands:
                with self.subTest(command=command):
                    output = subprocess.check_output(
                        CHECK + shlex.split(command), cwd=ROOT
                    )
                    self.assertEqual(json.loads(output).get("decision"), expected)

    def test_shell_guard(self):
        """Pass sample commands to PreToolUse as data, never to a shell."""
        cases = {
            2: (
                "git --git-dir=.git --work-tree=. rebase --continue",
                "git -C'folder name' -c color.ui=false push origin HEAD -f",
                "git --no-pager -C . pull --rebase",
                "git status && /usr/bin/git --bare push origin +HEAD:main",
                "git --no-pager --no-optional-locks rebase --onto main topic",
                "git --no-pager --no-optional-locks reset --hard HEAD~1",
                "/usr/bin/git update-ref refs/heads/topic HEAD",
                "git --no-pager --bare replace old new",
                "git --no-pager --no-optional-locks filter-branch HEAD",
                "/usr/bin/git filter-repo --force",
                "git branch --quiet -f topic main",
                "git branch -v -M old new",
                "git branch -D topic",
                "git branch -df topic",
                "git tag -af release -m test",
                "git --no-pager switch -C topic",
                "git checkout -q -B topic",
            ),
            0: (
                "git status",
                "git --no-pager log",
                "git diff -- push rebase",
                "git diff -- git rebase",
                "git switch -c feature",
                "git checkout -- -f",
                "git tag -a release -m '-f'",
            ),
        }
        for expected, commands in cases.items():
            for command in commands:
                self.assert_guard(command, expected)

    def test_commit_flags(self):
        """Reject flags before, between and after other commit arguments."""
        prefixes = (
            "git",
            "/usr/bin/git --no-pager",
            "git --no-pager --no-optional-locks",
        )
        for flag in ("--amend", "--no-verify", "-n"):
            for args in permutations(("-q", '-m "a message"', "file.py", flag)):
                for git in prefixes:
                    self.assert_guard(f"{git} commit {' '.join(args)}", 2)
        self.assert_guard("git commit -m test --amen", 2)
        self.assert_guard("git commit -m test --no-veri", 2)

    def test_default_branches(self):
        """Read the branch in disposable repos without making a commit."""
        for branch in ("main", "master"):
            with self.subTest(branch=branch), tempfile.TemporaryDirectory() as folder:
                subprocess.run(
                    ["git", "init", "-q", "-b", branch], cwd=folder, check=True
                )
                self.assert_guard("git commit -m test", 2, cwd=folder)
                self.assert_guard("git merge topic", 2, cwd=folder)
                self.assert_guard("git status", 0, cwd=folder)
        self.assert_guard("git commit -m test", 0)
        self.assert_guard("git merge main", 0)
        self.assert_guard("git switch main && git commit -m test", 2)
        self.assert_guard("cd ../other && git commit -m test", 2)

    def test_shell_boundaries(self):
        """Keep checking options across quoted paths and redirections."""
        self.assert_guard("git commit -an -m test", 2)
        self.assert_guard(
            "git --no-pager --no-optional-locks commit -am test --amend", 2
        )
        self.assert_guard('git commit -m test ";" --amend', 2)
        self.assert_guard("git commit -m test 2>&1 --no-verify", 2)
        self.assert_guard("git merge topic --no-verify", 2)
        self.assert_guard("git commit -m test \\\n --amend", 2)
        self.assert_guard('git commit -m test "(file).py" --no-verify', 2)
        self.assert_guard("git commit -m test # note\ngit push origin", 2)
        self.assert_guard("git status && /usr/bin/git commit -m test --amend", 2)
        self.assert_guard("git commit -m test -- file && git commit -m x -n", 2)

    def test_commit_data(self):
        """Flag text in a message, path or separate command is harmless."""
        for command in (
            'git commit -m "document --amend and --no-verify"',
            'git commit -m "--amend"',
            'git commit --message "--no-verify"',
            "git commit -F --amend",
            "git commit -mnotes -- --amend --no-verify -n",
            "git commit -m test -- path/to/git push",
            "git commit -m test && echo --no-verify",
            "git commit -m test # --amend",
            "git commit -m test\necho --amend",
            "git merge -n topic",
        ):
            self.assert_guard(command, 0)

    def assert_guard(self, command, expected, cwd=None):
        """Send shell text to the hook as data without executing it."""
        with self.subTest(command=command):
            result = subprocess.run(
                GUARD,
                cwd=cwd or self.repo,
                input=json.dumps({"tool_input": {"command": command}}),
                text=True,
                capture_output=True,
                check=False,
            )
            self.assertEqual(result.returncode, expected, result.stderr)
            if expected:
                self.assertIn("blocked", result.stderr)

    def test_secret_files(self):
        """Check dummy secrets and a readable control under the p5tc profile."""
        sandbox = ["codex", "sandbox", "-P", "p5tc", "--", "cat"]
        with tempfile.TemporaryDirectory(dir=ROOT) as folder:
            for name in (
                "env.example",
                ".env",
                ".env.local",
                "nested/app.env.local",
                ".npmrc",
                ".netrc",
                ".pypirc",
                ".git-credentials",
                "nested/credentials.json",
                "private.key",
                "secrets.json",
                "secrets/token",
            ):
                path = Path(folder, name)
                path.parent.mkdir(exist_ok=True)
                path.write_text("dummy", encoding="utf-8")
                with self.subTest(name=name):
                    result = subprocess.run(
                        sandbox + [path], cwd=ROOT, capture_output=True, check=False
                    )
                    if name == "env.example":
                        self.assertEqual(result.returncode, 0, result.stderr)
                        self.assertEqual(result.stdout, b"dummy", result.stderr)
                    else:
                        self.assertNotEqual(result.returncode, 0)
                        self.assertEqual(result.stdout, b"")

    def test_commit_message(self):
        """Run the original hook in a temporary repository without committing."""
        with tempfile.TemporaryDirectory() as folder:
            subprocess.run(["git", "init", "-q"], cwd=folder, check=True)
            subprocess.run(
                ["git", "config", "core.hooksPath", ROOT / ".githooks"],
                cwd=folder,
                check=True,
            )
            message = Path(folder, ".git/COMMIT_EDITMSG")
            for text, expected in (("one line", 0), ("two\nlines", 1)):
                message.write_text(text + "\n", encoding="utf-8")
                result = subprocess.run(
                    ["git", "hook", "run", "commit-msg", "--", message],
                    cwd=folder,
                    capture_output=True,
                    check=False,
                )
                self.assertEqual(result.returncode, expected, result.stderr)
                if expected:
                    self.assertIn(
                        b"Multi-line commit messages are forbidden",
                        result.stdout + result.stderr,
                    )
