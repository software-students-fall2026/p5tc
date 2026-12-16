"""Gate a single main push on its two successful Docker Hub publications."""

import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import time
import urllib.request

from deploy.receive import runtime_hash

REPO = "software-students-fall2026/p5tc"
PUBLISHERS = {
    "backend": "Publish backend image to Docker Hub",
    "frontend": "Publish verified image to Docker Hub",
}


def github(path):
    """Read Actions evidence. Never forward the token to log storage."""
    request = urllib.request.Request(f"https://api.github.com/repos/{REPO}/{path}")
    request.add_unredirected_header("Authorization", "Bearer " + os.environ["GH_TOKEN"])
    request.add_header("X-GitHub-Api-Version", "2026-03-10")
    with urllib.request.urlopen(request, timeout=15) as response:
        return response.read()


def successful(record):
    """Reject skipped steps, cancelled attempts and partial results."""
    return record["status"] == "completed" and record["conclusion"] == "success"


def publications(sha):
    """Return the unique successful run and attempt per publisher, or wait."""
    runs = []
    for name in PUBLISHERS:
        path = (
            f"actions/workflows/{name}.yml/runs?event=push&branch=main&head_sha={sha}"
        )
        data = json.loads(github(path))
        if data["total_count"] == 0:
            continue
        if data["total_count"] != 1:
            raise ValueError(f"Ambiguous {name} runs")
        (run,) = data["workflow_runs"]
        if any(
            run[key]["full_name"] != REPO for key in ("repository", "head_repository")
        ):
            raise ValueError(f"Unexpected {name} repository")
        workflow = f".github/workflows/{name}.yml"
        if (
            run["path"]
            not in (workflow, workflow + "@main", workflow + "@refs/heads/main")
            or run["event"] != "push"
            or run["head_branch"] != "main"
            or run["head_sha"] != sha
        ):
            raise ValueError(f"Unexpected {name} run")
        if run["status"] == "completed":
            if not successful(run):
                raise ValueError(f"{name} publication failed")
            runs.append([run["id"], run["run_attempt"]])
    if json.loads(github("git/ref/heads/main"))["object"]["sha"] != sha:
        raise ValueError("Newer main commit")
    return runs if len(runs) == len(PUBLISHERS) else None


def push_digest(sha, run, step_name):
    """Read only the named publish step from the successful attempt."""
    run_id, attempt = run
    data = json.loads(github(f"actions/runs/{run_id}/attempts/{attempt}/jobs"))
    (job,) = data["jobs"]
    (step,) = [step for step in job["steps"] if step["name"] == step_name]
    if (
        data["total_count"] != 1
        or job["run_id"] != run_id
        or job["head_sha"] != sha
        or not successful(job)
        or not successful(step)
    ):
        raise ValueError("Missing successful publish step")
    log = github(f"actions/jobs/{job['id']}/steps/{step['number']}/logs").decode("utf8")
    # Docker prints a separate summary for each tag, sometimes with a CI timestamp.
    matches = re.findall(
        rf"^(?:\d{{4}}-\S+Z )?{sha}: digest: (sha256:[0-9a-f]{{64}}) size: \d+\r?$",
        log,
        re.MULTILINE,
    )
    if len(matches) != 1:
        raise ValueError(f"Expected one SHA push digest from {step_name}")
    return matches[0]


def verify(sha, ip):
    """Use release.sh to compare CI digests with both public SHA tags."""
    for _ in range(60):
        runs = publications(sha)
        if runs:
            break
        time.sleep(15)
    else:
        raise TimeoutError("Waiting for both main publications timed out")
    digests = [
        push_digest(sha, run, name)
        for run, name in zip(runs, PUBLISHERS.values(), strict=True)
    ]
    release = subprocess.check_output(
        ["bash", "deploy/release.sh", sha, *digests, ip],
        env={"PATH": os.environ["PATH"]},
        text=True,
        timeout=120,
    )
    return {"runs": runs, "release": release}


def ssh_command(work, ip):
    """Pin the exact operator-verified host key and use one private identity."""
    host_key = os.environ["DEPLOY_HOST_KEY"]
    key = os.environ["DEPLOY_SSH_KEY"].strip()
    if not key or not re.fullmatch(r"ssh-ed25519 [A-Za-z0-9+/]+=*", host_key):
        raise ValueError("Missing SSH identity or invalid host key")
    identity = work / "identity"
    identity.touch(mode=0o600)
    identity.write_text(key + "\n", encoding="ascii")
    hosts = work / "known_hosts"
    hosts.write_text(f"[{ip}]:2222 {host_key}\n", encoding="ascii")
    return [
        "ssh",
        "-F",
        "/dev/null",
        "-T",
        "-p",
        "2222",
        "-i",
        str(identity),
        "-o",
        "IdentitiesOnly=yes",
        "-o",
        "BatchMode=yes",
        "-o",
        "StrictHostKeyChecking=yes",
        "-o",
        f"UserKnownHostsFile={hosts}",
        "-o",
        "GlobalKnownHostsFile=/dev/null",
        "-o",
        "ConnectTimeout=15",
        f"p5tc-deploy@{ip}",
    ]


def deploy(sha, ip, plan):
    """Confirm freshness again after the Droplet finishes its serial pulls."""

    def check_current():
        if publications(sha) != plan["runs"]:
            raise ValueError("Publisher attempts changed")

    release = plan["release"]
    if not (
        plan["runs"]
        and release.startswith(f"RELEASE_SHA={sha}\n")
        and release.endswith(f"PUBLIC_IP={ip}\n")
        and release.count("\n") == 4
    ):
        raise ValueError("Unexpected release metadata")
    check_current()
    with tempfile.TemporaryDirectory(dir=os.environ["RUNNER_TEMP"]) as work:
        with subprocess.Popen(
            ssh_command(Path(work), ip),
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
            env={"PATH": os.environ["PATH"]},
        ) as remote:
            remote.stdin.write(runtime_hash(Path.cwd()) + "\n" + release)
            remote.stdin.flush()
            # Never forward raw server or CI logs to GitHub Actions.
            for line in remote.stdout:
                if line == "READY\n":
                    check_current()
                    remote.stdin.write("ACTIVATE\n")
                    remote.stdin.flush()
                    break
            else:
                raise RuntimeError("SSH connection or server preflight failed")
            if "OK\n" not in remote.stdout or remote.wait() != 0:
                raise RuntimeError("Activation failed. Inspect the Droplet.")
    print(f"Verified and activated {sha}")


def main():
    """Keep the deployment identity out of the publication and registry checks."""
    sha = os.environ["GITHUB_SHA"]
    if (
        os.environ["GITHUB_REPOSITORY"] != REPO
        or os.environ["GITHUB_EVENT_NAME"] != "push"
        or os.environ["GITHUB_REF"] != "refs/heads/main"
        or not re.fullmatch("[0-9a-f]{40}", sha)
    ):
        raise ValueError("Expected a full main push SHA from the team repository")
    ip = os.environ["DROPLET_IP"]
    plan = Path(os.environ["RUNNER_TEMP"]) / "p5tc-release.json"
    if sys.argv[1] == "verify":
        plan.write_text(json.dumps(verify(sha, ip)), encoding="ascii")
    elif sys.argv[1] == "deploy":
        deploy(sha, ip, json.loads(plan.read_text(encoding="ascii")))
    else:
        raise ValueError("Expected verify or deploy")


if __name__ == "__main__":
    main()
