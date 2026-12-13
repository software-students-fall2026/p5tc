"""Check literal Git commands before Codex runs them."""

import json
import os
import re
import shlex
import subprocess
import sys

OVERRIDES = ("-C", "-c", "--git-dir", "--work-tree", "--config-env", "--namespace")
PROTECTED = {
    "push",
    "send-pack",
    "rebase",
    "pull",
    "reset",
    "update-ref",
    "filter-branch",
    "filter-repo",
    "replace",
}
REF_COMMANDS = {"branch", "tag", "checkout", "switch"}


def shell_commands(command):
    """Split on shell operators before shlex strips quotes from paths like ';'."""
    # Skip escapes, quoted strings and redirects. A shell comment ends the command.
    parts = r"""\\.|'[^']*'|"(?:[^"\\]|\\.)*"|[<>]&|&>|((?<!\S)#[^\n]*|[();&|\n]+)"""
    command = command.replace("\\\n", "")
    start = 0
    for match in re.finditer(parts, command):
        if match[1]:
            yield command[start : match.start()]
            start = match.end()
    yield command[start:]


def blocked_options(subcommand, words):
    """Check options up to the pathspec separator."""
    for arg in words:
        if arg == "--":
            break
        if subcommand in REF_COMMANDS:
            if arg.startswith("--force") or re.match(r"^-[adqstv]*[fBCDM]", arg):
                return True
            if subcommand != "tag":
                continue
        elif arg.startswith(("--am", "--no-veri")):
            return True  # Git accepts abbreviations of --amend and --no-verify.
        elif subcommand == "commit" and re.match(r"^-[abeiopqsvz]*n", arg):
            return True  # -n and bundles such as -an bypass the commit hook.
        # Consume a separate message or file argument, even if it looks like a flag.
        if arg in {"--message", "--file"} or re.fullmatch(r"-[abeiopqsvz]*[mF]", arg):
            next(words, None)
    return False


def git_command(command):
    """Return the first Git subcommand and its remaining arguments."""
    words = shlex.shlex(command, posix=True, punctuation_chars="<>")
    words.commenters = ""
    words.whitespace_split = True
    for word in words:
        if os.path.basename(word) != "git":
            continue
        for arg in words:
            if arg.startswith(OVERRIDES) or not arg.startswith("-"):
                return arg, words
    return "", ()


def on_feature_branch():
    """Require a named branch outside main and master."""
    ref = subprocess.run(
        ["git", "symbolic-ref", "--quiet", "HEAD"],
        capture_output=True,
        text=True,
        check=False,
    )
    name = ref.stdout.strip()
    return (
        ref.returncode == 0
        and name.startswith("refs/heads/")
        and name not in {"refs/heads/main", "refs/heads/master"}
    )


def blocked(command):
    """Inspect literal Git commands without running the supplied shell input."""
    checkout_changed = False
    for part in shell_commands(command):
        action, args = git_command(part)
        if action.startswith(OVERRIDES) or action in PROTECTED:
            return True
        if action in REF_COMMANDS | {"commit", "merge"} and blocked_options(
            action, args
        ):
            return True
        if action in {"commit", "merge"} and (
            checkout_changed or not on_feature_branch()
        ):
            return True
        # The hook sees HEAD before any part of the command has run.
        if action in {"switch", "checkout"} or re.match(r"\s*(cd|pushd|popd)\b", part):
            checkout_changed = True
    return False


if __name__ == "__main__":
    try:
        if blocked(json.load(sys.stdin)["tool_input"]["command"]):
            print("Git history changes and hook bypasses are blocked.", file=sys.stderr)
            sys.exit(2)
    except (KeyError, OSError, TypeError, ValueError):
        print("Cannot parse shell command safely.", file=sys.stderr)
        sys.exit(2)
