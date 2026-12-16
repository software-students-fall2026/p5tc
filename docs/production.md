# DigitalOcean production runbook

Tony prepares the first release manually in steps 1–7. Leave
`DEPLOY_ENABLED` unset until [step 8](#8-enable-automatic-updates).
The 512 MB Droplet uses one public IPv4 address, two prebuilt linux/amd64
images and Atlas Free. The [development stack](../compose.yaml) stays separate.

An automatic Ubuntu upgrade exhausted memory and the kernel killed
`localedef` before the application was deployed. After reboot Tony verified
458 MiB physical RAM, 271 MiB available, 1 GiB temporary host swap, 5 GB
free disk, Docker active and no failed systemd services. Recheck the host
before enabling updates and monitor it thereafter. Treat swap as emergency
capacity for the host.

The backend and web containers have 160 MiB and 32 MiB RAM limits.
[Matching combined memory and swap limits](https://docs.docker.com/engine/containers/resource_constraints/#prevent-a-container-from-using-swap)
keep them off swap on hosts with swap accounting. At both limits the
observed idle baseline would leave roughly 79 MiB for additional demand.
These limits reserve no memory. Pulls, Ubuntu updates, Compose and Certbot
can still cause host pressure. One synchronous Gunicorn worker serializes
memory-intensive password checks. Expect requests to queue during slow
Atlas operations. Verify the budgets under load before relying on them.

## 1. Verify locally on the Mac

Use the trusted clone, Codex CLI, Python 3.12, Node 24, OpenSSL, Docker
Desktop in Linux mode, Buildx and Compose 2.30+ for
[raw env files](https://docs.docker.com/reference/compose-file/container-spec/#format).
Run the safeguards in a normal terminal because nested macOS sandboxing
can block the dummy-file test. Run the commands from the repo root and
stop at any failure.

```bash
git branch --show-current
git status --short
git diff --check
python3 -m unittest discover -s tests -v
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r backend/requirements.txt coverage black pylint
python -m unittest -v backend.tests.test_production.ReadinessTests
python -m coverage run --source=backend --omit='backend/tests/*' -m unittest discover -s backend/tests -v
python -m coverage report -m --precision=2 --fail-under=80
python -m black --check backend/app.py backend/tests/test_production.py backend/integration_tests/test_initialization.py deploy
python -m pylint backend/app.py backend/tests/test_production.py backend/integration_tests/test_initialization.py deploy/*.py deploy/tests/*.py
node --version
node --test --experimental-test-coverage --test-coverage-lines=80 \
  --test-coverage-include='web/game/*.js' --test-coverage-include='Assets/character/*.js' \
  web/game/tests/*.test.js Assets/character/tests/*.test.mjs
node --test --experimental-test-coverage --test-coverage-lines=80 \
  --test-coverage-include='web/lobby/*.js' web/lobby/tests/*.test.mjs
docker compose version
docker buildx version
python -m coverage run --source=deploy --omit='deploy/tests/*' -m unittest discover -s deploy/tests -v
python -m coverage report -m --precision=2 --fail-under=80
PYTHONOPTIMIZE=2 bash scripts/test_production.sh
PYTHONOPTIMIZE=2 bash scripts/smoke_production.sh --config-only
docker version
bash scripts/smoke_production.sh
bash scripts/test_mongodb.sh
```

The offline checks use dummy settings and simulate GitHub, Docker, SSH,
failed copies, validation, activation, restoration and certificate checks.
For just the deployment path, run
`python -m unittest -v deploy.tests.test_automate deploy.tests.test_receive deploy.tests.test_install_release`.
Both validation scripts use isolated Python to ignore `PYTHONOPTIMIZE`.
The smoke test builds **local test images**
in a unique project with random loopback ports, a temporary self-signed
certificate and injected Mongomock. It first runs the temporary Nginx
listener alone, checks the challenge and 404 responses on other paths,
then removes it before starting the HTTPS stack. It checks the production
challenge path, redirects, API, protected JS, audio, fonts, artwork, signup, CSRF,
logout and certificate rotation via the live and archive mounts.
No certificate trust is installed on the Mac. The separate MongoDB
test creates and removes its own local database. Expect three OK summaries
including the new readiness check. No production settings are needed.

Before a PR, inspect the diff and new files, review the recorded tests
and check the supervisor's own transcript pairs for secrets. Use the team
repository and a separate teammate's review. Record actual human checks
and link the transcripts. A successful local test does not replace that review.

## 2. Select a release on the Mac

Wait for teammate approval and integration of backend publishing (PR #22),
the runtime (PR #23) and Phase 3. Select a main release containing all three.
Check both successful Actions push runs on **the same main commit**.
Copy the full 40-character SHA and the top-level `sha256:…` digest printed
for each SHA-tagged Docker push. Do not use a layer digest, local image ID
or a floating tag. Both images must be accessible on Docker Hub.

The helper compares the two reviewed digests with the same SHA tag in
[Buildx](https://docs.docker.com/reference/cli/docker/buildx/imagetools/inspect/).
A digest fixes content, but cannot prove which source built it. The human
CI comparison is essential. Use a fresh directory for each release.
Use the existing `~/.ssh/p5tc_ed25519` identity. The server key must already
be trusted for this address. If SSH refuses the connection, verify the
fingerprint independently through the Droplet console before updating
known hosts. Keep strict checking enabled for both SSH and SCP.
Run the first line to enter Bash, then enter the remaining commands.

```bash
bash
set -euo pipefail
read -r -p 'Reviewed main SHA: ' SHA
read -r -p 'Backend push digest including sha256: ' BACKEND
read -r -p 'Web push digest including sha256: ' WEB
read -r -p 'Droplet public IPv4: ' IP
read -r -p 'SSH user: ' SSH_USER
git fetch origin main
[[ $SHA =~ ^[0-9a-f]{40}$ ]]
git merge-base --is-ancestor "$SHA" origin/main
bundle=$(mktemp -d)
git archive "$SHA" compose.production.yaml deploy env.example | tar -xf - -C "$bundle"
bash "$bundle/deploy/release.sh" "$SHA" "$BACKEND" "$WEB" "$IP" > "$bundle/release.conf"
cat "$bundle/release.conf"
ssh_options=(-i "$HOME/.ssh/p5tc_ed25519" -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes)
ssh "${ssh_options[@]}" "$SSH_USER@$IP" "mkdir -m 700 p5tc-$SHA"
scp "${ssh_options[@]}" -r "$bundle/." "$SSH_USER@$IP:p5tc-$SHA/"
ssh "${ssh_options[@]}" "$SSH_USER@$IP"
```

The remote directory must be new. After a successful transfer, reuse the
reviewed upload for retries. Inspect any interrupted upload separately.
The bundle contains only the production files, dummy example and public
release metadata. No source checkout, private keys or login settings are
transferred. Keep the previous verified bundle for rollback.

## 3. Check the Droplet

Use Ubuntu 24.04 x86_64, Docker Engine and Compose 2.30+. In the DigitalOcean
firewall allow inbound TCP 80 and 443 from the internet, and restrict SSH
to your administrator address. Leave 8000 and 27017 closed. Allow outbound
DNS, HTTPS and Atlas connections. Atlas should allow only the Droplet's
outbound address, with the app user limited to `readWrite` on `archives`.
Keep the IP stable. Changing it requires a new certificate and allowlist check.

```bash
uname -m
systemctl is-active docker
systemctl --failed
sudo docker version
sudo docker compose version
sudo docker info --format '{{.CgroupVersion}}'
sudo ss -ltn '( sport = :80 or sport = :443 or sport = :8000 or sport = :27017 )'
free -m
swapon --show
df -h / /var/lib/docker
sudo docker system df
systemctl list-timers --all apt-daily.timer apt-daily-upgrade.timer
systemctl is-active apt-daily.service apt-daily-upgrade.service
sudo dpkg --audit
ps -eo pid,comm,rss --sort=-rss | head -15
vmstat 2 10
sudo journalctl -k --since '24 hours ago' --grep='Out of memory|Killed process|oom-kill'
systemctl list-timers --all | grep -i certbot || true
```

Expect both apt services to be inactive (a nonzero `is-active` exit is
normal here) and `dpkg --audit` to print nothing. If an update is running,
let it finish before installing dependencies, pulling images or recreating
containers. Investigate a partial upgrade, new OOM kills, sustained swap
traffic or low disk space before continuing. Allow space for the current
release, the previous release and unpacking new layers. Check again after
pulling. Leave automatic security updates enabled. This runbook assumes
free ports for the first installation. On later releases, confirm that
the production Nginx container owns those ports.

### Verify and recover temporary swap after a reboot

Run `sudo swapon --show --bytes` and `free -m`. If the expected swap file
is active, leave it alone. If absent, use the exact absolute path Tony used
when creating the existing file. Re-enable it only after checking ownership,
permissions, size and its swap signature. Stop if any check fails.

```bash
(
    set -euo pipefail
    read -r -p 'Existing 1 GiB swap file, absolute path: ' swap_path
    [[ $swap_path == /* ]]
    sudo test -f "$swap_path"
    sudo test ! -L "$swap_path"
    [[ $(sudo stat -c '%u:%a:%s' -- "$swap_path") == 0:600:1073741824 ]]
    [[ $(sudo blkid -p -s TYPE -o value -- "$swap_path") == swap ]]
    active=$(sudo swapon --show=NAME --noheadings --raw)
    if ! grep -Fxq -- "$swap_path" <<< "$active"; then
        sudo swapon -- "$swap_path"
    fi
    sudo swapon --show --bytes
    free -m
)
```

This [swapon procedure](https://man7.org/linux/man-pages/man8/swapon.8.html)
reactivates the existing file for this boot. It leaves `/etc/fstab`
unchanged. If the path is unknown, the file is missing, or the signature
differs, investigate before proceeding. Never recreate, truncate or run
`mkswap` on the existing file as part of this check.

## 4. Prepare the installer and backend settings on the Droplet

Use Bash and the SHA from step 2. Keep this session or redefine both
functions when returning. Review the uploaded installer before using sudo.
This block only defines commands and prepares the settings directory.
The actual release starts in step 6.

```bash
read -r -p 'Reviewed main SHA: ' SHA
install_release() {
    local sha=$1 src="$HOME/p5tc-$1" tool="/opt/p5tc/install-$1.py"
    shift
    [[ $sha =~ ^[0-9a-f]{40}$ ]] || return 1
    sudo install -d -m 755 /opt/p5tc &&
        sudo install -m 700 "$src/deploy/install_release.py" "$tool" &&
        sudo /usr/bin/python3 -I "$tool" "$sha" --bundle "$src" "$@"
}
p5tc() {
    sudo env -i PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin \
        HOME=/root COMPOSE_DISABLE_ENV_FILE=1 docker compose --parallel 1 -p p5tc-production \
        --env-file /opt/p5tc/current/release.conf -f /opt/p5tc/current/compose.production.yaml "$@"
}
cat "$HOME/p5tc-$SHA/release.conf"
sudo install -d -m 700 /etc/p5tc
```

Confirm the four public values against step 2. Create the following file
**on the server only**. For a first deployment, the block below reads the
Atlas settings without echoing them, generates a stable signing key and
refuses to replace an existing file. A [getpass warning](https://docs.python.org/3/library/getpass.html)
terminates the process before fallback input can echo to the terminal.
If you already have production settings, skip creation,
keep the original key and use `sudoedit /etc/p5tc/backend.env` on the server
to match [env.example](../env.example). Supply one unquoted `NAME=value`
per line with no shell escaping, inline comments or embedded newlines.
Use a bare Atlas hostname and the unencoded password. Compose fixes
`APP_ENV=production` and `ARCHIVE_STORE=mongo` even if the file differs.
The backend rejects missing or blank required settings and weak signing keys.

```bash
sudo /usr/bin/python3 -I - <<'PY'
import getpass
import os
import secrets
import warnings
from pathlib import Path

warnings.simplefilter("error", getpass.GetPassWarning)
path = Path("/etc/p5tc/backend.env")
if path.exists():
    raise SystemExit("Keeping the existing file. Check its settings privately.")
settings = {"APP_ENV": "production", "ARCHIVE_STORE": "mongo"}
for name in ("MONGO_HOST", "MONGO_APP_USERNAME", "MONGO_APP_PASSWORD"):
    value = getpass.getpass(name + " (hidden): ")
    if not value.strip() or any(c in value for c in "\r\n\0"):
        raise SystemExit("Invalid input. No file created.")
    settings[name] = value
settings["FLASK_SECRET_KEY"] = secrets.token_hex(32)
os.umask(0o077)
with path.open("x", encoding="utf-8") as output:
    for name, value in settings.items():
        print(f"{name}={value}", file=output)
PY
sudo stat -c '%U:%G %a' /etc/p5tc/backend.env
```

Expect `root:root 600`. Stop if settings are missing or permissions differ. Use
`config --quiet` or `config --images` only. Full Compose output, unfiltered
Docker inspect and environment dumps can reveal secrets. Docker administrators
can access container environments. Limit Docker and sudo access accordingly.
Never copy this file into the repo, release bundle, chat or Actions. Preserve
the signing key privately across releases.

## 5. Prepare HTTPS on the Droplet

[Let's Encrypt supports IP certificates](https://letsencrypt.org/2026/01/15/6day-and-ip-general-availability)
with a 160-hour lifetime. Its [Certbot instructions for IPs](https://letsencrypt.org/2026/03/11/shorter-certs-certbot)
require version 5.4+ for webroot. Use a dedicated
[Certbot virtual environment](https://certbot.eff.org/instructions?os=pip&ws=other)
and one systemd timer. The venv needs manual security updates. Use wheels
to avoid compiling on the Droplet. Review the installed version and the
[Certbot options](https://eff-certbot.readthedocs.io/en/stable/man/certbot.html)
before accepting the CA terms.

```bash
sudo apt-get update
sudo apt-get install -y python3-venv openssl ca-certificates curl
sudo python3 -m venv /opt/p5tc-certbot
sudo /opt/p5tc-certbot/bin/python -m pip install --no-cache-dir --only-binary=:all: 'certbot>=5.4,<6'
sudo /opt/p5tc-certbot/bin/certbot --version
free -m
```

In step 6, `--bootstrap` requests first issuance only. The script uses
the pinned web image on port 80,
serves only the ACME challenge and returns 404 elsewhere. It runs a
staging dry run, then requests a trusted certificate with
`--ip-address` and `--required-profile shortlived`. Answer the Certbot
prompts directly. It checks the trust chain and IP and stops its temporary
listener on exit, confirming removal before activation. **Stop on any error.**
After an interrupted bootstrap, check
`sudo docker ps -a --filter label=org.p5tc.bootstrap=true` and the ports
from step 3. If an abandoned temporary listener is still running, verify
its identity and stop only that container with `sudo docker stop CONTAINER_ID`.
If a lineage exists, inspect
`sudo /opt/p5tc-certbot/bin/certbot certificates --cert-name p5tc` and
resolve the problem before proceeding. Never delete an existing lineage
to force issuance. Keep port 80 open for renewal.

## 6. Start services and schedule renewal on the Droplet

The manual [installer](../deploy/install_release.py) copies the reviewed
files into a temporary directory, checks the public metadata, validates
Compose and pulls both pinned images serially. A disposable backend
container checks production settings using an injected in-memory database.
This verifies configuration without contacting Atlas. After any requested
first issuance, a separate container tests Nginx and the certificate.
Neither check publishes ports. These steps must pass before replacing
any live containers. During updates allow for each short-lived check
alongside the running stack.

The installer starts the stack from `/opt/p5tc/releases/SHA`, waits for
health and requests `/api/ready` over trusted HTTPS through loopback. Only
after success does it atomically switch `/opt/p5tc/current`. An existing
SHA must have identical files. Startup performs the existing index checks,
seed upserts and counter initialization on Atlas. No manual import is needed.
Only proceed when authorized to run this normal production initialization.

**First installation with no certificate** uses the following command.
If a valid `p5tc` lineage already exists, omit `--bootstrap`. A failed
first activation removes the incomplete Compose stack and preserves
server credentials and certificate files. Stop and diagnose any failure.

```bash
free -m
install_release "$SHA" --bootstrap
```

After successful activation run the [renewal checks](../deploy/enable-renewal.sh).
The script verifies the units, runs a manual Certbot renewal dry run,
starts the actual oneshot and checks its result. It enables the timer
only if all checks pass. A failed check on a later release leaves any
previously enabled timer in place. Investigate failures immediately.

```bash
sudo env -i HOME=/root PATH=/opt/p5tc-certbot/bin:/usr/bin:/bin \
    /bin/bash /opt/p5tc/current/deploy/enable-renewal.sh
```

Verify service status and resource limits separately.

```bash
sudo systemctl list-timers --all p5tc-renew.timer
sudo journalctl -u p5tc-renew.service -n 30 --no-pager
p5tc config --images
p5tc ps
sudo docker stats --no-stream
sudo docker inspect --format '{{.Name}} RAM={{.HostConfig.Memory}} combined={{.HostConfig.MemorySwap}} OOM={{.State.OOMKilled}} restarts={{.RestartCount}}' \
    "$(p5tc ps -q backend)" p5tc-https
for service in backend game-client; do
    echo "$service"
    p5tc exec -T "$service" cat /sys/fs/cgroup/memory.swap.max /sys/fs/cgroup/memory.swap.current /sys/fs/cgroup/memory.events
done
free -m
vmstat 2 10
df -h /
```

Inspect only the selected Docker fields. RAM and combined budgets should
match in bytes (167772160 for backend, 33554432 for web). With cgroup v2,
expect the first two numbers for each container to be zero, and no
increases in `oom` or `oom_kill`. Missing swap counters or a Docker swap
limit warning require checking enforcement. Repeat during login and
renewal. Watch `vmstat` columns `si` and `so` after the first sample for
sustained host swap traffic. If usage grows or OOM kills recur, pause
the rollout and diagnose the pressure before increasing any limits.

The timer runs twice daily with jitter and catches up after downtime.
The oneshot runs [Certbot renewal](https://eff-certbot.readthedocs.io/en/stable/using.html#renewing-certificates)
for the named lineage. It verifies the on-disk chain and IP and compares the
leaf fingerprint to the certificate served on loopback. A mismatch triggers
`nginx -t`, a graceful reload and a second TLS check. Failed renewal or
validation stops before reload. A failed reload or stale listener fails the
unit and is checked again next run, even if Certbot has nothing due. The web
container mounts only this lineage's live and archive directories read-only
so renewed symlinks remain valid. The renewal process never needs Atlas settings.

Check the timer and actual expiry daily. No external alerting service is
configured. Investigate any failed service or certificate with less than
48 hours left promptly. Monthly, review Certbot updates and repeat the dry
run after upgrading the venv with the same pip command plus `--upgrade`.
A dry run exercises validation without installing the staging certificate.
Verify a real fingerprint change and a successful service run after the first
scheduled renewal. Do not routinely force issuance.

## 7. Independently verify the public site from the Mac

Use a new terminal. Do not skip certificate verification.

```bash
printf 'Droplet public IPv4: '
read -r IP
curl -sSI "http://$IP/game/?probe=1"
curl -fsS "https://$IP/api/health"
curl -fsS "https://$IP/api/ready"
curl -sSI "https://$IP/"
curl -sSI "https://$IP/game/app.js"
curl -sSI "https://$IP/api/archive"
curl -sSI "https://$IP/art/hall_background_v001.png"
curl -sSI "http://$IP/.well-known/acme-challenge/missing"
openssl s_client -connect "$IP:443" -noservername -verify_ip "$IP" -verify_return_error </dev/null |
    openssl x509 -noout -dates -fingerprint -sha256 -checkend 172800
```

Use OpenSSL 3 for the final check.
Expect a 308 to the same HTTPS path and query, `ok` and `ready` JSON, two
302 redirects to login, a 401 for the archive, a 200 for art and a 404 for
the missing challenge. Open `https://<IP>/auth/login` in a private window.
Check the certificate and the Secure, HttpOnly, SameSite=Lax cookie.
Use only an authorized existing account for live sign-in, game, sound,
archive, sign-out and protected-route checks. If none exists, leave those
checks pending and use the local smoke test. Avoid live signup or edits
unless separately authorized. Compare memory during sign-in and during a
renewal dry run with the app running. Keep a record of the observed peaks.

## 8. Enable automatic updates

Keep the switch off until the current release contains the Phase 3 installer,
both images are publicly pullable by digest, and steps 3–7 pass. For a site
already on Phase 2, use a [manual update](#recovery-and-later-manual-releases)
first. Preserve the existing IP, settings and certificate. No second bootstrap
is needed.

### Set up a deployment identity once

On the Mac, generate a new key outside the checkout. Use an unused filename
and stop if prompted to overwrite. This key has no passphrase so Actions
can use it unattended. Keep the private part out of chat, terminal output
and the repository. Transfer only the public line to the administrator
session. Keep the existing administrator identity separate.

```bash
ssh-keygen -t ed25519 -N '' -f "$HOME/.ssh/p5tc_actions" -C p5tc-actions
cat "$HOME/.ssh/p5tc_actions.pub"
```

On the Droplet, use the administrator account and the reviewed upload
from step 2. Stop on any error or unexpected existing account, rule, file
or listener. Check that `/opt/p5tc`, the current release and their parents
are root-controlled. Review [receive.py](../deploy/receive.py) before
installing it. It runs isolated Python with the current root-owned installer.
Give the new account no Docker membership, writable home or other sudo rule.

```bash
(
set -euo pipefail
read -r -p 'Manually installed Phase 3 SHA: ' SHA
[[ $SHA =~ ^[0-9a-f]{40}$ && $(sudo readlink -f /opt/p5tc/current) == "/opt/p5tc/releases/$SHA" ]]
sudo namei -l /opt/p5tc/current/deploy/install_release.py
sudo install -o root -g root -m 700 "$HOME/p5tc-$SHA/deploy/receive.py" /opt/p5tc/receive.py
sudo useradd --system --no-create-home --home-dir /var/empty/p5tc --shell /bin/sh p5tc-deploy
sudo install -d -o root -g root -m 755 /var/empty/p5tc
read -r -p 'New Actions public key line: ' PUB
[[ $PUB =~ ^ssh-ed25519[[:space:]][A-Za-z0-9+/=]+[[:space:]]p5tc-actions$ ]]
printf 'restrict %s\n' "$PUB" | sudo tee /etc/ssh/p5tc-deploy.pub >/dev/null
sudo chmod 644 /etc/ssh/p5tc-deploy.pub
echo 'p5tc-deploy ALL=(root) NOPASSWD: /usr/bin/python3 -I -S /opt/p5tc/receive.py' |
    sudo tee /etc/sudoers.d/.p5tc-check >/dev/null
sudo chmod 440 /etc/sudoers.d/.p5tc-check
sudo visudo -cf /etc/sudoers.d/.p5tc-check
sudo mv /etc/sudoers.d/.p5tc-check /etc/sudoers.d/p5tc-deploy
sudo visudo -c
sudo -l -U p5tc-deploy
id p5tc-deploy
)
```

Keep TCP 22 restricted to the administrator. Use a separate IPv4 socket on
2222 for the hosted runner. [Systemd socket activation](https://man7.org/linux/man-pages/man5/systemd.socket.5.html)
starts [sshd in inetd mode](https://man.openbsd.org/sshd#i) only on demand.
This leaves the existing SSH service alone. The [forced command](https://man.openbsd.org/sshd_config#ForceCommand)
ignores client commands. The key can request production image changes, so
protect it even though it cannot open a shell or upload files.

```bash
(
set -euo pipefail
[[ -z $(sudo ss -Hltn 'sport = :2222') ]]
sudo tee /etc/ssh/p5tc-deploy.conf >/dev/null <<'EOF'
HostKey /etc/ssh/ssh_host_ed25519_key
AllowUsers p5tc-deploy
AuthorizedKeysFile /etc/ssh/p5tc-deploy.pub
UsePAM yes
AuthenticationMethods publickey
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
PermitTTY no
DisableForwarding yes
PermitUserRC no
MaxSessions 1
LoginGraceTime 15
ForceCommand /usr/bin/sudo -n /usr/bin/python3 -I -S /opt/p5tc/receive.py
EOF
sudo tee /etc/systemd/system/p5tc-deploy.socket >/dev/null <<'EOF'
[Socket]
ListenStream=0.0.0.0:2222
Accept=yes
MaxConnections=3
MaxConnectionsPerSource=1
[Install]
WantedBy=sockets.target
EOF
sudo tee /etc/systemd/system/p5tc-deploy@.service >/dev/null <<'EOF'
[Service]
ExecStartPre=/usr/bin/install -d -m 0755 /run/sshd
ExecStart=/usr/sbin/sshd -i -f /etc/ssh/p5tc-deploy.conf
StandardInput=socket
StandardOutput=socket
StandardError=journal
EOF
sudo /usr/sbin/sshd -t -f /etc/ssh/p5tc-deploy.conf
sudo systemd-analyze verify /etc/systemd/system/p5tc-deploy{.socket,@.service}
sudo systemctl daemon-reload
sudo systemctl enable --now p5tc-deploy.socket
sudo systemctl is-active p5tc-deploy.socket
sudo ss -ltn 'sport = :2222'
)
```

Check the service and the single sudo grant before allowing runner traffic
to TCP 2222 in the DigitalOcean and host firewalls. Restrict the source
to trusted runner egress where available. [Standard hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners#ip-addresses)
use changing addresses. Allowing all IPv4 sources on **2222 only** exposes
that key-only listener to the internet. If this exposure is unacceptable,
keep automation off until a trusted runner with fixed egress is available.
Keep 8000 and 27017 closed.

### Enter GitHub settings manually

Protect `main` with teammate review. In repository Settings → Environments
create `production`. Under [deployment branches and tags](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments#deployment-branches-and-tags)
select only the branch `main`, with no tags, wildcards or PR refs. If the
repository cannot enforce this restriction, leave the key unset. Configure
the following values in the team repository. Use Settings → Secrets and
variables → Actions for repository values.

| Scope | Name | Exact value or source |
| --- | --- | --- |
| Repository secrets | `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN` | Existing Docker Hub publisher login and token with read/write access to both image repositories. Keep them in the publishing workflows. |
| Production environment secret | `DEPLOY_SSH_KEY` | Complete multiline private key from `~/.ssh/p5tc_actions`, including both boundary lines. Never use the admin key or a repository secret here. |
| Repository variable | `DROPLET_IP` | Public IPv4 in the active release and certificate, without a port or scheme. |
| Repository variable | `DEPLOY_HOST_KEY` | Exactly `ssh-ed25519 BASE64` from the Droplet console, with one space, no IP, comment or trailing newline. |
| Repository variable | `DEPLOY_ENABLED` | Set to `true` last. Unset or `false` skips new deployments. |

Obtain the host key independently through the **DigitalOcean console**.
Compare its fingerprint with the trusted admin record. Never trust a network
scan on first contact. For rotation, disable deployment, verify the new key
out of band, then replace the variable.

```bash
sudo ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
sudo awk '{print $1, $2}' /etc/ssh/ssh_host_ed25519_key.pub
```

GitHub provides the short-lived token with `actions: read` and
`contents: read`. No PAT, DigitalOcean API token, registry login on the
Droplet, Atlas password or Flask key is needed in the deployment workflow.

### Observe a release and recover

On the next approved main push, watch [Deploy to DigitalOcean](../.github/workflows/deploy.yml).
One job at a time polls [both push runs](https://docs.github.com/en/rest/actions/workflow-runs#list-workflow-runs-for-a-workflow)
up to 60 times at 15-second intervals. The [runner](../deploy/automate.py)
requires one matching run per workflow and reads the successful attempt's
[named publishing step log](https://docs.github.com/en/rest/actions/workflow-jobs#download-step-logs-for-a-workflow-run-job).
It matches the SHA-tagged Docker push summary and compares both digests
using [release.sh](../deploy/release.sh). Missing logs, changed output,
incomplete checks, ambiguous runs or digest drift stop the release.
PRs never enter this workflow.

The forced command receives a checksum and the four public release fields.
Under the same lock as renewal and manual releases, the receiver compares
its own code and the installed runtime files with the checkout, then
runs Phase 2 validation and pulls. Docker output stays off the SSH channel.
Actions rechecks the main tip and both attempts before SSH and again before
authorizing activation. A newer push after that final check queues behind
the running job. The installer waits for health and verified HTTPS readiness
before advancing `current`. Check the resulting SHA, resources, timer and
public site with steps 6–7. Continue daily expiry and disk checks.

If a gate fails, inspect both publishers and the current SHA. After fixing
the cause, rerun the deployment job only for the current main push. A lock
conflict can be retried after renewal finishes. A lost connection during
activation leaves the result uncertain. Inspect the host before retrying.
Set `DEPLOY_ENABLED=false`, clear pending jobs and let active operations finish before maintenance,
manual rollback, or changing any file in the installer's release list.
Install changed runtime files manually from a reviewed SHA and refresh
`/opt/p5tc/receive.py` if it changed. Recheck steps 6–7 before re-enabling.
To revoke access, close port 2222, disable the socket with
`sudo systemctl disable --now p5tc-deploy.socket`, remove the deployment
key from GitHub and revoke its public key on the server. Check existing
sessions separately.

## Recovery and later manual releases

On the Droplet use the `p5tc` function from step 4. Check the actual
certificate and read the renewal journal privately. Keep HTTPS running
during an ACME outage. Correct IP, firewall, webroot, time, storage or
memory issues first. After correction, repeat the renewal dry run and
`sudo systemctl start p5tc-renew.service`. Never fall back to serving
credentials over plain HTTP. If Nginx cannot start, repair the certificate
and configuration before restarting. Inspect for accidental expiry well
before the short lifetime runs out.

```bash
p5tc ps -a
sudo docker stats --no-stream
sudo systemctl status p5tc-renew.timer --no-pager
sudo journalctl -u p5tc-renew.service --since '2 days ago' --no-pager
sudo openssl x509 -in /etc/letsencrypt/live/p5tc/cert.pem -noout -dates -fingerprint -sha256 -checkend 172800
sudo docker exec p5tc-https nginx -t -c /tmp/nginx.conf
```

If memory pressure returns, stop the backend with `p5tc stop backend`
while diagnosing. Check Atlas networking, the database user's privileges
and server-only settings for a persistent readiness 503. A Docker
unhealthy status alone does not restart a running process. Check for OOM
kills and repeated restarts before bringing the backend up again.

Keep the previous release directory and its two cached images. Before
updating, record `readlink -f /opt/p5tc/current`. Use the same IP,
signing key and certificate lineage. Repeat steps 2 and 3 for a new release,
and define the step 4 functions. Use a maintenance window. Activation and
renewal share an exclusive lock. Run **one** of the following commands.

For a new uploaded bundle:

```bash
read -r -p 'Verified new SHA: ' SHA
install_release "$SHA"
```

For a manual rollback to a retained compatible release:

```bash
read -r -p 'Previously verified SHA: ' OLD_SHA
sudo /usr/bin/python3 -I /opt/p5tc/current/deploy/install_release.py "$OLD_SHA" --rollback
```

Both paths validate the candidate and pull before recreation. A failed
copy, configuration check, pull or Nginx test leaves the active pointer
and running services alone. If startup or the HTTPS check fails, the installer
attempts to restore the previous stack using cached images without pulling.
It still reports failure. Docker replacements can cause downtime. Power loss,
forced termination or failed recovery can leave mixed containers. Inspect
`readlink -f /opt/p5tc/current`, `p5tc ps -a` and actual images before retrying
the known-good SHA. Never proceed on a failed command. Repeat the renewal
and public checks in steps 6 and 7 after a successful change. Rollback
cannot undo Atlas writes.

## Course review on 2026-12-16

Check the [course requirements](../instructions-agentic.md) again before
submission. This review covers the Phase 3 working tree.

| Area | Evidence and remaining work |
| --- | --- |
| Subsystems | MongoDB, Flask in `backend/` and the Nginx client in `web/`. Each custom service has a Dockerfile. The web build also packages shared assets. |
| Language | The course requires primarily Python. The application directories contain 472 Python lines and 2,361 JavaScript lines including the earlier lobby and character previews, excluding tests. The course gives no counting rule. Confirm the interpretation with the instructor. |
| CI/CD | Separate subsystem workflows cover PRs and pushes to main. The deployment gate uses both main publications. Integrate PRs #22 and #23 and Phase 3 with approval, complete step 8 and verify a live deployment separately. |
| Tests | Unit coverage exceeded 80% in the backend and each frontend suite. Repeat on CI's Node 24 and run both Docker suites and the safeguards in step 1. Exercise real issuance, renewal, session behavior and memory separately. |
| Security | Keep the production file root-only, restrict Docker access, validate IP certificates and monitor expiry. Review new code, dependencies, diffs and transcripts for sensitive content. Preserve instructor automations. |
| Documentation | README includes subsystem badges, image and teammate links, local setup and a pending link to the team-written report. Confirm teammate details, test setup from a clean clone and supply the instructors with required configuration guidance privately. |
| Supervision | Use the feature branch and the team repo. Keep the dated decisions, record corrections and only claim human checks actually performed. Use single-line commits without trailers and avoid shared history rewrites. Refresh only your own transcript pairs before PR and merge. |
| Submission | Include Goal and issue, Agents used and models, Supervision, Human verification, Problems found and Transcript links. Require another teammate's approval with their own checks and recording links. The team handles the report, instructor access, repository submission and communication directly. |
