"""Forced SSH command for updates using only the reviewed runtime on disk."""

import fcntl
import hashlib
import os
from pathlib import Path
import shutil
import signal
import sys
import tempfile

if __name__ == "__main__":
    # Invoked with -I -S. Only the administrator can install these modules.
    sys.path.insert(0, "/opt/p5tc/current")

from deploy import install_release as installer


def runtime_hash(directory):
    """Bind CI's runtime files to the installed template in a fixed order."""
    digest = hashlib.sha256(Path(__file__).read_bytes())
    for name in installer.FILES:
        if name != "release.conf":
            digest.update(name.encode("ascii"))
            digest.update(hashlib.sha256((directory / name).read_bytes()).digest())
    return digest.hexdigest()


def receive(root, stream, reply):
    """Never accept commands, paths, scripts or Compose files from SSH."""

    def read_lines(count):
        signal.alarm(90)
        try:
            return "".join(stream.readline(128) for _ in range(count))
        finally:
            signal.alarm(0)

    def authorize():
        print("READY", file=reply, flush=True)
        if read_lines(1) != "ACTIVATE\n":
            raise ValueError("Missing activation confirmation")

    fingerprint = read_lines(1)
    metadata = read_lines(4)
    sha = metadata.split("\n", 1)[0].removeprefix("RELEASE_SHA=")
    with (root / "release.lock").open("a", encoding="ascii") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        active = (root / "current").resolve(strict=True)
        if active.parent != root / "releases":
            raise ValueError("Manual installation required")
        installer.check_files(active)
        if fingerprint != runtime_hash(active) + "\n":
            raise ValueError("Runtime changed. Manual installation required.")
        with tempfile.TemporaryDirectory(dir=root) as staging:
            source = Path(staging)
            (source / "deploy").mkdir()
            for name in installer.FILES:
                if name != "release.conf":
                    shutil.copyfile(active / name, source / name)
            (source / "release.conf").write_text(metadata, encoding="ascii")
            installer.install_release(root, sha, source, before_activate=authorize)
    print("OK", file=reply, flush=True)


def serve(root):
    """Keep Docker output, diagnostics and stdin off the SSH control channel."""
    os.umask(0o022)
    with (
        os.fdopen(os.dup(0), "r", encoding="ascii") as stream,
        os.fdopen(os.dup(1), "w", encoding="ascii") as reply,
        open(os.devnull, "r+", encoding="ascii") as sink,
    ):
        for descriptor in (0, 1, 2):
            os.dup2(sink.fileno(), descriptor)
        receive(root, stream, reply)


if __name__ == "__main__":
    serve(installer.ROOT)
