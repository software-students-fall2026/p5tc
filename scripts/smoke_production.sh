#!/usr/bin/env bash
# Local images, ephemeral TLS, an injected Mongomock database and loopback only.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
work=$(cd "$work" && pwd -P)
project="p5tc-smoke-$(python3 -c 'import uuid; print(uuid.uuid4().hex)')"
export COMPOSE_DISABLE_ENV_FILE=1 PUBLIC_IP=127.0.0.1 BACKEND_ENV_FILE="$work/dummy.settings"
unset COMPOSE_ENV_FILES COMPOSE_PROFILES
export RELEASE_SHA=$(printf '%040d' 1)
export BACKEND_DIGEST=sha256:$(printf '%064d' 2)
export WEB_DIGEST=sha256:$(printf '%064d' 3)
stack() {
    docker compose -p "$project" -f compose.production.yaml -f "$work/local.yaml" "$@"
}
started=false
cleanup() {
    local status=$?
    if "$started"; then stack down --volumes --rmi local || status=1; fi
    rm -rf "$work"
    exit "$status"
}
trap cleanup EXIT

mkdir -p "$work/acme/.well-known/acme-challenge"
echo proof > "$work/acme/.well-known/acme-challenge/test"
cat > "$work/openssl.cnf" <<'CONFIG'
[req]
prompt = no
distinguished_name = subject
x509_extensions = extensions
[subject]
CN = 127.0.0.1
[extensions]
subjectAltName = IP:127.0.0.1
basicConstraints = critical,CA:TRUE
CONFIG
issue_test_cert() {
    openssl req -x509 -newkey rsa:2048 -nodes -days 1 -config "$work/openssl.cnf" \
        -keyout "$work/privkey$1.pem" \
        -out "$work/fullchain$1.pem" 2>"$work/cert.log"
    # Stream regular files only. Create and replace the symlinks on Linux.
    COPYFILE_DISABLE=1 tar -C "$work" -cf - "privkey$1.pem" "fullchain$1.pem" |
        stack run --rm --no-deps -T cert-helper -ec '
            cd /etc/letsencrypt/archive/p5tc
            tar -xf -
            chmod 600 "privkey$1.pem"
            cd /etc/letsencrypt/live/p5tc
            for name in privkey fullchain; do
                ln -s "../../archive/p5tc/$name$1.pem" "$name.next"
                mv -f "$name.next" "$name.pem"
            done
        ' sh "$1"
}
cat > "$BACKEND_ENV_FILE" <<'DUMMY'
MONGO_HOST=cluster.example.mongodb.net
MONGO_APP_USERNAME=dummy
MONGO_APP_PASSWORD=dummy-only
FLASK_SECRET_KEY=only-for-tests-never-use-in-production
DUMMY
cat > "$work/smoke.py" <<'PY'
"""Run the production session code with local, in-memory data only."""

import mongomock

from backend.app import create_app

app = create_app(db=mongomock.MongoClient().archives)
PY
cat > "$work/local.yaml" <<YAML
volumes:
  tls-live: {}
  tls-archive: {}
services:
  cert-helper:
    build: {context: ., dockerfile: web/Dockerfile}
    platform: linux/amd64
    network_mode: none
    entrypoint: ["/bin/sh"]
    volumes:
      - tls-live:/etc/letsencrypt/live/p5tc
      - tls-archive:/etc/letsencrypt/archive/p5tc
  bootstrap:
    build: {context: ., dockerfile: web/Dockerfile}
    platform: linux/amd64
    mem_limit: 32m
    memswap_limit: 32m
    ports: ["127.0.0.1::80"]
    volumes:
      - ./deploy/bootstrap.conf:/etc/nginx/conf.d/default.conf:ro
      - $work/acme:/var/www/p5tc:ro
    healthcheck:
      test: ["CMD", "wget", "-q", "-O", "/dev/null", "http://127.0.0.1/.well-known/acme-challenge/test"]
      interval: 2s
      timeout: 3s
      retries: 10
  backend:
    image: !reset null
    build: {context: ., dockerfile: backend/Dockerfile}
    volumes: ["$work/smoke.py:/app/smoke.py:ro"]
    command: ["gunicorn", "--bind=0.0.0.0:8000", "--workers=1", "--threads=1", "smoke:app"]
  game-client:
    image: !reset null
    container_name: !reset null
    build: {context: ., dockerfile: web/Dockerfile}
    ports: !override ["127.0.0.1::80", "127.0.0.1::443"]
    volumes: !override
      - ./deploy/nginx.conf.template:/etc/nginx/p5tc.template:ro
      - $work/acme:/var/www/p5tc:ro
      - tls-live:/etc/letsencrypt/live/p5tc:ro
      - tls-archive:/etc/letsencrypt/archive/p5tc:ro
YAML

# Refuse to touch production names, ports, mounts or registry images.
stack config --format json | python3 -I -c '
import json, sys
config = json.load(sys.stdin)
assert config["name"] == sys.argv[1]
assert set(config["services"]) == {"bootstrap", "backend", "game-client", "cert-helper"}
assert not config["services"]["backend"].get("ports")
assert set(config["volumes"]) == {"tls-live", "tls-archive"}
for name, volume in config["volumes"].items():
    assert volume["name"] == sys.argv[1] + "_" + name
    assert not volume.get("external") and not volume.get("driver_opts")
    assert volume.get("driver", "local") == "local"
for name, service in config["services"].items():
    assert "build" in service and not service.get("image")
    assert not service.get("container_name")
    for port in service.get("ports", []):
        assert port["host_ip"] == "127.0.0.1" and not port.get("published")
    mounts = service.get("volumes", [])
    for mount in mounts:
        assert not mount["source"].startswith(("/etc/", "/var/www/"))
    expected = {}
    if name in ("game-client", "cert-helper"):
        expected = {f"/etc/letsencrypt/{part}/p5tc": ("tls-" + part, name == "game-client")
                    for part in ("live", "archive")}
    assert {m["target"]: (m["source"], m.get("read_only", False))
            for m in mounts if m["type"] == "volume"} == expected
' "$project"
if [[ ${1:-} == --config-only ]]; then echo "Isolated smoke configuration passed"; exit; fi
touch "$work/cookies"
request() {
    curl -q --noproxy '*' --max-time 12 -sS --cacert "$work/fullchain1.pem" \
        -b "$work/cookies" -c "$work/cookies" -o "$work/body" -D "$work/headers" \
        -w '%{http_code}' "$@"
}
expect() {
    local status=$1 actual
    shift
    actual=$(request "$@")
    if [[ "$status" != "$actual" ]]; then
        echo "Expected $status, received $actual for $1" >&2
        exit 1
    fi
}
docker version --format '{{.Server.Version}}'
existing=$(docker volume ls -q --filter "name=^${project}_tls-")
[[ -z "$existing" ]] || { echo "Refusing to reuse smoke test volumes" >&2; exit 1; }
started=true
stack up -d --build --wait --wait-timeout 90 bootstrap
bootstrap="http://$(stack port bootstrap 80)"
expect 200 "$bootstrap/.well-known/acme-challenge/test"
grep -qx proof "$work/body"
for path in / /.well-known/acme-challenge/missing /auth/login /api/health /game/ /art/hall_background_v001.png; do
    expect 404 "$bootstrap$path"
done
stack rm --stop --force bootstrap
echo "Temporary bootstrap listener served only the ACME challenge"

stack build cert-helper
issue_test_cert 1
stack up -d --build --wait --wait-timeout 150 backend game-client
stack exec -T game-client nginx -t -c /tmp/nginx.conf
http="http://$(stack port game-client 80)"
https="https://$(stack port game-client 443)"
expect 200 "$http/.well-known/acme-challenge/test"
grep -qx proof "$work/body"
expect 308 "$http/game/?check=1"
grep -Fiq 'Location: https://127.0.0.1/game/?check=1' "$work/headers"
expect 421 "$http/" -H 'Host: wrong.example'
expect 200 "$https/api/health"
expect 200 "$https/api/ready"
expect 401 "$https/api/archive"
expect 404 "$https/check"
expect 200 "$https/art/hall_background_v001.png"
expect 302 "$https/game/app.js"
grep -Fiq 'Location: /auth/login' "$work/headers"
expect 200 "$https/auth/signup"
grep -Eiq '^Set-Cookie: .*Secure' "$work/headers"
csrf=$(sed -n 's/.*name="csrf" value="\([^"]*\)".*/\1/p' "$work/body")
expect 302 "$https/auth/signup" --data "csrf=$csrf&username=Tester&password=dummy-only&confirm=dummy-only"
for asset in '' app.js audio/page0.wav fonts/Mali-SemiBold.ttf; do
    expect 200 "$https/game/$asset"
    grep -Fiq 'Cache-Control: private, no-store' "$work/headers"
    test -s "$work/body"
done
expect 200 "$https/api/archive"
csrf=$(python3 -c 'import json, sys; print(json.load(sys.stdin)["csrf"])' < "$work/body")
expect 403 "$https/auth/logout" -X POST
expect 200 "$https/auth/logout" -X POST -H "X-CSRF-Token: $csrf"
expect 302 "$https/game/"

# Match Certbot's relative symlinks and check that a fresh TLS connection
# trusts the replacement after a graceful reload, without restarting Compose.
issue_test_cert 2
# Verify both replacement files from the read-only Nginx mounts before reload.
stack exec -T game-client sh -ec '
    cd /etc/letsencrypt/live/p5tc
    rotated() {
        [ "$(readlink "$1.pem")" = "../../archive/p5tc/${1}2.pem" ] &&
            [ -s "$1.pem" ] && cat "$1.pem" >/dev/null
    }
    remaining=10
    until rotated fullchain && rotated privkey; do
        if [ "$remaining" -eq 0 ]; then
            echo "Rotated certificate and key were not both readable in Nginx after 10s" >&2
            exit 1
        fi
        sleep 1
        remaining=$((remaining - 1))
    done
'
stack exec -T game-client nginx -t -c /tmp/nginx.conf
stack exec -T game-client nginx -s reload -c /tmp/nginx.conf
curl -q --noproxy '*' --retry 5 --retry-all-errors --retry-delay 1 --max-time 8 \
    --cacert "$work/fullchain2.pem" -fsS "$https/api/health"
echo "Local HTTPS, certificate rotation, ACME, redirects, secure sessions, CSRF and asset checks passed"
