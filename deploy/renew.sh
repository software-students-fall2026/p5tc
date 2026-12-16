#!/usr/bin/env bash
# Run as a systemd oneshot. A prior reload may have failed even if no
# certificate is due now, so compare the actual TLS listener on every run.
set -euo pipefail
: "${PUBLIC_IP:?Missing public IPv4 address}"
lineage=/etc/letsencrypt/live/p5tc

certbot renew --cert-name p5tc --quiet
openssl verify -purpose sslserver -verify_ip "$PUBLIC_IP" \
    -untrusted "$lineage/chain.pem" "$lineage/cert.pem"
expected=$(openssl x509 -in "$lineage/cert.pem" -noout -sha256 -fingerprint)

serving_current() {
    local actual
    actual=$(timeout 5 openssl s_client -connect 127.0.0.1:443 -noservername \
        -verify_ip "$PUBLIC_IP" -verify_return_error </dev/null |
        openssl x509 -noout -sha256 -fingerprint) || return 1
    [[ -n "$actual" && "$actual" == "$expected" ]]
}

if ! serving_current; then
    docker exec p5tc-https nginx -t -c /tmp/nginx.conf
    docker exec p5tc-https nginx -s reload -c /tmp/nginx.conf
    for attempt in 1 2 3 4 5; do
        sleep 1
        if serving_current; then
            echo "Verified renewed certificate on port 443."
            exit 0
        fi
    done
    echo "The HTTPS listener did not serve the renewed certificate." >&2
    exit 1
fi
