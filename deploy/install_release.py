"""Install or restore one reviewed release on the Droplet."""

import argparse
import fcntl
import ipaddress
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = Path("/opt/p5tc")
FILES = (
    "release.conf",
    "compose.production.yaml",
    "env.example",
    "deploy/bootstrap.conf",
    "deploy/bootstrap.sh",
    "deploy/enable-renewal.sh",
    "deploy/install_release.py",
    "deploy/nginx.conf.template",
    "deploy/renew.sh",
    "deploy/p5tc-renew.service",
    "deploy/p5tc-renew.timer",
)


def run(*args):
    """Fail on any nonzero exit and isolate Compose from the caller's settings."""
    result = subprocess.run(
        args,
        env={
            "PATH": "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
            "HOME": "/root",
            "COMPOSE_DISABLE_ENV_FILE": "1",
        },
        stdout=(
            subprocess.PIPE
            if args[0] == "curl" or args[:2] == ("docker", "ps")
            else None
        ),
        text=True,
        check=True,
    )
    return result.stdout


def compose(directory, *args):
    """Use the same project name across immutable release directories."""
    run(
        "docker",
        "compose",
        "--parallel",
        "1",
        "-p",
        "p5tc-production",
        "--env-file",
        directory / "release.conf",
        "-f",
        directory / "compose.production.yaml",
        *args,
    )


def public_ip(directory, sha):
    """Accept only the four public fields emitted by release.sh."""
    metadata = (directory / "release.conf").read_text(encoding="ascii")
    match = re.fullmatch(
        rf"RELEASE_SHA={sha}\n"
        r"BACKEND_DIGEST=sha256:[0-9a-f]{64}\n"
        r"WEB_DIGEST=sha256:[0-9a-f]{64}\n"
        r"PUBLIC_IP=([0-9.]+)\n",
        metadata,
    )
    if not match:
        raise ValueError("Invalid release metadata or SHA")
    address = ipaddress.IPv4Address(match[1])
    if not address.is_global or address.is_multicast:
        raise ValueError("Expected a public IPv4 address")
    return str(address)


def check_files(source):
    """Reject incomplete bundles, including a damaged rollback target."""
    if source.is_symlink() or (source / "deploy").is_symlink():
        raise ValueError("Expected real release directories")
    for name in FILES:
        item = source / name
        if item.is_symlink() or not item.is_file():
            raise ValueError(f"Missing or invalid release file {name}")


def prepare(source, target, work):
    """Copy into an unpublished directory or verify an existing release."""
    if target.exists() or source is None:
        check_files(target)
    if source is None:
        return target
    check_files(source)
    candidate = work / "bundle"
    (candidate / "deploy").mkdir(parents=True)
    for name in FILES:
        shutil.copyfile(source / name, candidate / name)
        if (
            target.exists()
            and (candidate / name).read_bytes() != (target / name).read_bytes()
        ):
            raise ValueError("Existing release differs. Refusing to overwrite it.")
    return target if target.exists() else candidate


def preflight(directory, bootstrap):
    """Finish every fallible prerequisite before changing live containers."""
    compose(directory, "config", "--quiet")
    compose(directory, "pull")
    # Exercise the image's production configuration checks without connecting
    # to Atlas. This temporary process never serves requests or publishes ports.
    disposable = ("run", "--rm", "--no-deps", "--pull", "never", "-T")
    compose(
        directory,
        *disposable,
        "backend",
        "python",
        "-c",
        "import mongomock, os\n"
        "from backend.app import create_app\n"
        "if os.getenv('APP_ENV') != 'production' or os.getenv('ARCHIVE_STORE') != 'mongo':\n"
        "    raise SystemExit('Expected production MongoDB configuration')\n"
        "create_app(db=mongomock.MongoClient().archives)",
    )
    if bootstrap:
        run("bash", directory / "deploy/bootstrap.sh")
    # Test the certificate, key and rendered candidate without binding host ports.
    compose(
        directory,
        *disposable,
        "game-client",
        "/bin/sh",
        "-ec",
        "envsubst '${PUBLIC_IP}' < /etc/nginx/p5tc.template > /tmp/nginx.conf\n"
        "nginx -t -c /tmp/nginx.conf",
    )


def start(directory, ip):
    """Require container health and a verified HTTPS response from this host."""
    compose(
        directory,
        "up",
        "-d",
        "--no-build",
        "--pull",
        "never",
        "--wait",
        "--wait-timeout",
        "180",
    )
    body = run(
        "curl",
        "-q",
        "--noproxy",
        "*",
        "-fsS",
        "--max-time",
        "10",
        "--connect-to",
        f"{ip}:443:127.0.0.1:443",
        f"https://{ip}/api/ready",
    )
    if json.loads(body) != {"status": "ready"}:
        raise RuntimeError("HTTPS readiness check failed")


def activate(candidate, previous, ip, work):
    """Publish the pointer last. Recover from a partially completed Compose up."""
    pointer = work / "current"
    pointer.symlink_to(candidate)
    try:
        start(candidate, ip)
        pointer.replace(work.parent / "current")
    except (
        OSError,
        ValueError,
        RuntimeError,
        subprocess.CalledProcessError,
        KeyboardInterrupt,
    ):
        if previous:
            print(
                "Activation failed. Restoring the previous local images.",
                file=sys.stderr,
            )
            start(previous, ip)
        else:
            print(
                "Initial startup failed. Removing the incomplete stack.",
                file=sys.stderr,
            )
            compose(candidate, "down")
        raise


def install_release(root, sha, source=None, bootstrap=False, *, before_activate=None):
    """Install from a bundle or select an existing version for manual rollback."""
    if not re.fullmatch("[0-9a-f]{40}", sha):
        raise ValueError("Expected a full commit SHA")
    current = root / "current"
    releases = root / "releases"
    releases.mkdir(exist_ok=True)
    target = releases / sha
    previous = current.resolve(strict=True) if current.is_symlink() else None
    if previous:
        if previous.parent != releases or bootstrap:
            raise ValueError("Invalid active release or repeated bootstrap")
    elif (
        current.exists()
        or run(
            "docker",
            "ps",
            "-aq",
            "--filter",
            "label=com.docker.compose.project=p5tc-production",
        ).strip()
    ):
        raise RuntimeError(
            "Unmanaged production stack or directory. Inspect before continuing."
        )

    with tempfile.TemporaryDirectory(dir=root) as staging:
        work = Path(staging)
        candidate = prepare(source, target, work)
        ip = public_ip(candidate, sha)
        if previous and public_ip(previous, previous.name) != ip:
            raise ValueError(
                "Changing the production IP requires separate certificate setup"
            )
        preflight(candidate, bootstrap)
        if before_activate is not None:
            before_activate()
        if candidate != target:
            candidate.rename(target)
        activate(target, previous, ip, work)


def main():
    """Serialize manual changes with other releases and certificate renewal."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sha")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--bundle", type=Path)
    mode.add_argument("--rollback", action="store_true")
    parser.add_argument("--bootstrap", action="store_true")
    args = parser.parse_args()
    if args.rollback and args.bootstrap:
        parser.error("Rollback cannot request first issuance")
    os.umask(0o022)
    with (ROOT / "release.lock").open("a", encoding="ascii") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        install_release(ROOT, args.sha, args.bundle, args.bootstrap)
    print(f"Verified and activated {args.sha}")


if __name__ == "__main__":
    main()
