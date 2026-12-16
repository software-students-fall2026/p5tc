#!/usr/bin/env bash
# First issuance only, run manually on the Droplet before starting Compose.
set -euo pipefail
cd "$(dirname "$0")/.."
certbot=/opt/p5tc-certbot/bin/certbot
version=$("$certbot" --version 2>&1 | awk '$1 == "certbot" {print $2}')
if [[ -z "$version" ]] || ! dpkg --compare-versions "$version" ge 5.4.0; then
    echo "IP webroot challenges require Certbot 5.4 or newer." >&2
    exit 1
fi
if [[ -e /etc/letsencrypt/live/p5tc || -e /etc/letsencrypt/renewal/p5tc.conf ]]; then
    echo "Existing p5tc lineage. Check it and use the renewal service." >&2
    exit 1
fi
ip=$(sed -n 's/^PUBLIC_IP=//p' release.conf)
digest=$(sed -n 's/^WEB_DIGEST=//p' release.conf)
[[ $ip =~ ^[0-9.]+$ && $digest =~ ^sha256:[0-9a-f]{64}$ ]] || exit 1
install -d -m 755 /var/www/p5tc
listener=$(docker run -d --rm --pull=never --memory=32m --memory-swap=32m -p 80:80 \
    --label org.p5tc.bootstrap=true \
    --mount "type=bind,src=$PWD/deploy/bootstrap.conf,dst=/etc/nginx/conf.d/default.conf,readonly" \
    --mount type=bind,src=/var/www/p5tc,dst=/var/www/p5tc,readonly \
    "tonyyzzz/p5tc-web@$digest")
cleanup() {
    local status=$? remaining
    docker stop "$listener" >/dev/null || status=1
    remaining=$(docker ps -aq --filter "id=$listener") || status=1
    if [[ -n "$remaining" ]]; then
        echo "Bootstrap listener still exists. Check port 80 before retrying." >&2
        status=1
    fi
    exit "$status"
}
trap cleanup EXIT
docker exec "$listener" nginx -t
options=(certonly --cert-name p5tc --required-profile shortlived
    --webroot --webroot-path /var/www/p5tc --ip-address "$ip")
"$certbot" "${options[@]}" --dry-run
"$certbot" "${options[@]}"
openssl verify -purpose sslserver -verify_ip "$ip" \
    -untrusted /etc/letsencrypt/live/p5tc/chain.pem /etc/letsencrypt/live/p5tc/cert.pem
