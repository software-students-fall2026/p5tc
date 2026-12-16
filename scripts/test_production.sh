#!/usr/bin/env bash
# Offline regression checks. Only "docker compose config" uses the real CLI.
set -euo pipefail
cd "$(dirname "$0")/.."
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export COMPOSE_DISABLE_ENV_FILE=1 BACKEND_ENV_FILE="$work/dummy.settings"
unset COMPOSE_ENV_FILES COMPOSE_PROFILES
export RELEASE_SHA=$(printf '%040d' 1)
export BACKEND_DIGEST=sha256:$(printf '%064d' 2)
export WEB_DIGEST=sha256:$(printf '%064d' 3)
export PUBLIC_IP=192.0.2.1
cat > "$BACKEND_ENV_FILE" <<'DUMMY'
APP_ENV=development
ARCHIVE_STORE=mock
MONGO_HOST=cluster.example.mongodb.net
MONGO_APP_USERNAME=dummy
MONGO_APP_PASSWORD=dummy$DOLLAR#value
FLASK_SECRET_KEY=only-for-tests-never-use-in-production
DUMMY

config() { docker compose -f compose.production.yaml config "$@"; }
# Ignore PYTHONOPTIMIZE and user site customizations for these assertions.
config --format json | python3 -I -c '
import json, os, sys
model = json.load(sys.stdin)
services = model["services"]
assert set(services) == {"backend", "game-client"}
api, web = services["backend"], services["game-client"]
for service, name, digest, limit in (
    (api, "backend", "BACKEND_DIGEST", 160), (web, "web", "WEB_DIGEST", 32)
):
    assert "build" not in service
    expected = "tonyyzzz/p5tc-" + name + ":" + os.environ["RELEASE_SHA"]
    assert service["image"] == expected + "@" + os.environ[digest]
    assert service["platform"] == "linux/amd64"
    assert int(service["mem_limit"]) == limit * 1024 * 1024
    assert service.get("memswap_limit") == service["mem_limit"], "Unexpected container swap allowance"
    assert service["logging"]["options"]["max-file"] == "2"
assert not api.get("ports")
assert "--workers=1" in api["command"] and "--threads=1" in api["command"]
probe = api["healthcheck"]["test"]
assert probe[:5] == ["CMD", "python", "-I", "-S", "-c"]
assert "HEAD /api/ready " in probe[-1]
compile(probe[-1], "readiness probe", "exec")
env = api["environment"]
assert env["APP_ENV"] == "production" and env["ARCHIVE_STORE"] == "mongo"
# Compose escapes literal dollars when serializing a reusable config.
assert env["MONGO_APP_PASSWORD"].replace("$$", "$") == "dummy$DOLLAR#value"
assert web["environment"] == {"PUBLIC_IP": os.environ["PUBLIC_IP"]}
assert {int(p["published"]) for p in web["ports"]} == {80, 443}
assert all(m["read_only"] for m in web["volumes"])
assert {m["target"] for m in web["volumes"]} == {
    "/etc/nginx/p5tc.template", "/var/www/p5tc",
    "/etc/letsencrypt/live/p5tc", "/etc/letsencrypt/archive/p5tc"
}
'
for field in RELEASE_SHA BACKEND_DIGEST WEB_DIGEST PUBLIC_IP; do
    if (unset "$field"; config --quiet) 2>/dev/null; then
        echo "Accepted missing $field" >&2
        exit 1
    fi
done
if BACKEND_ENV_FILE="$work/absent" config --quiet 2>/dev/null; then
    echo "Accepted missing backend settings" >&2
    exit 1
fi
echo "Production Compose checks passed"

# Test the manual release and timer paths without a registry, CA or daemon.
export TRACE="$work/trace"
cat > "$work/stub" <<'STUB'
#!/usr/bin/env bash
set -eu
tool=$(basename "$0")
echo "$tool $*" >> "$TRACE"
case "$tool $*" in
    "docker buildx imagetools inspect tonyyzzz/p5tc-backend:$RELEASE_SHA")
        echo "Digest: $BACKEND_DIGEST" ;;
    "docker buildx imagetools inspect tonyyzzz/p5tc-web:$RELEASE_SHA")
        echo "Digest: $WEB_DIGEST" ;;
    "certbot --version") echo "certbot 5.4.0" ;;
    "dpkg --compare-versions 5.4.0 ge 5.4.0") test "$SCENARIO" != old_version ;;
    "docker run -d --rm --pull=never --memory=32m --memory-swap=32m -p 80:80 "*"tonyyzzz/p5tc-web@$WEB_DIGEST")
        echo test-listener ;;
    "docker exec test-listener nginx -t"|"docker stop test-listener") ;;
    "docker ps -aq --filter id=test-listener")
        if [[ $SCENARIO == stuck_listener ]]; then echo test-listener; fi ;;
    "certbot certonly --cert-name p5tc --required-profile shortlived --webroot --webroot-path "*" --ip-address $PUBLIC_IP --dry-run")
        test "$SCENARIO" != failed_staging ;;
    "certbot certonly --cert-name p5tc --required-profile shortlived --webroot --webroot-path "*" --ip-address $PUBLIC_IP")
        test "$SCENARIO" != failed_issuance ;;
    "certbot renew --cert-name p5tc "*) test "$SCENARIO" != ca_failure ;;
    "openssl verify "*) test "$SCENARIO" != invalid ;;
    "openssl x509 -in "*) echo new ;;
    "timeout 5 openssl s_client "*) echo handshake ;;
    "openssl x509 -noout "*)
        read -r input
        if [[ $SCENARIO == unchanged ]] ||
           { [[ $SCENARIO == changed ]] && grep -q 'nginx -s reload' "$TRACE"; }; then
            echo new
        else
            echo old
        fi ;;
    "docker exec p5tc-https nginx -t -c /tmp/nginx.conf") test "$SCENARIO" != bad_config ;;
    "docker exec p5tc-https nginx -s reload -c /tmp/nginx.conf") test "$SCENARIO" != failed_reload ;;
    "sleep 1") ;;
    *) exit 2 ;;
esac
STUB
chmod +x "$work/stub"
for tool in docker certbot openssl timeout sleep dpkg; do ln -s stub "$work/$tool"; done
export PATH="$work:$PATH"
release() { bash deploy/release.sh "$@"; }
release "$RELEASE_SHA" "$BACKEND_DIGEST" "$WEB_DIGEST" 1.1.1.1 > "$work/release"
grep -qx "RELEASE_SHA=$RELEASE_SHA" "$work/release"
grep -qx "BACKEND_DIGEST=$BACKEND_DIGEST" "$work/release"
grep -qx "WEB_DIGEST=$WEB_DIGEST" "$work/release"
reject_release() {
    if release "$@" > "$work/rejected" 2>/dev/null || [[ -s "$work/rejected" ]]; then
        echo "Expected rejection without partial release output" >&2
        exit 1
    fi
}
reject_release latest "$BACKEND_DIGEST" "$WEB_DIGEST" 1.1.1.1
reject_release "$RELEASE_SHA" "$WEB_DIGEST" "$WEB_DIGEST" 1.1.1.1
reject_release "$RELEASE_SHA" "$BACKEND_DIGEST" "$BACKEND_DIGEST" 1.1.1.1
reject_release "$RELEASE_SHA" "$BACKEND_DIGEST" "$WEB_DIGEST" 127.0.0.1
echo "Release validation checks passed"

# Redirect all absolute bootstrap paths into the temporary test directory.
mkdir -p "$work/opt/p5tc/deploy" "$work/opt/p5tc-certbot/bin" "$work/var/www"
ln -s "$work/stub" "$work/opt/p5tc-certbot/bin/certbot"
printf 'PUBLIC_IP=%s\nWEB_DIGEST=%s\n' "$PUBLIC_IP" "$WEB_DIGEST" > "$work/opt/p5tc/release.conf"
sed -e "s|/opt/|$work/opt/|g" -e "s|/etc/letsencrypt/|$work/etc/letsencrypt/|g" \
    -e "s|/var/www/|$work/var/www/|g" deploy/bootstrap.sh > "$work/opt/p5tc/deploy/bootstrap.sh"
for scenario in old_version failed_staging failed_issuance stuck_listener issued; do
    : > "$TRACE"
    status=0
    SCENARIO=$scenario bash "$work/opt/p5tc/deploy/bootstrap.sh" > "$work/result" 2>&1 || status=$?
    if [[ $scenario == issued ]]; then
        test "$status" -eq 0
        grep -q '^openssl verify ' "$TRACE"
    else
        test "$status" -ne 0
    fi
    if [[ $scenario == old_version ]]; then
        if grep -q '^docker ' "$TRACE"; then exit 1; fi
    else
        grep -qx 'docker stop test-listener' "$TRACE"
        test "$(tail -1 "$TRACE")" = "docker ps -aq --filter id=test-listener"
        grep '^certbot certonly ' "$TRACE" | head -1 | grep -q ' --dry-run$'
        if [[ $scenario == failed_staging ]]; then
            test "$(grep -c '^certbot certonly ' "$TRACE")" = 1
        else
            test "$(grep -c '^certbot certonly ' "$TRACE")" = 2
        fi
    fi
    echo "Bootstrap check passed for $scenario"
done

for scenario in unchanged changed ca_failure invalid bad_config failed_reload stale; do
    : > "$TRACE"
    status=0
    SCENARIO=$scenario bash deploy/renew.sh > "$work/result" 2>&1 || status=$?
    case "$scenario" in
        changed|unchanged) test "$status" -eq 0 ;;
        *) test "$status" -ne 0 ;;
    esac
    case "$scenario" in
        changed|failed_reload|stale)
            grep '^docker ' "$TRACE" | diff -u - <(printf '%s\n' \
                'docker exec p5tc-https nginx -t -c /tmp/nginx.conf' \
                'docker exec p5tc-https nginx -s reload -c /tmp/nginx.conf') ;;
        bad_config) grep -q 'nginx -t' "$TRACE"; test "$(grep -c '^docker ' "$TRACE")" = 1 ;;
        *) if grep -q '^docker ' "$TRACE"; then exit 1; fi ;;
    esac
    echo "Renewal check passed for $scenario"
done
