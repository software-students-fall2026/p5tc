#!/usr/bin/env bash
# Print a nonsecret release file only after BOTH push digests match one SHA.
set -euo pipefail

if [[ $# != 4 || ! $1 =~ ^[0-9a-f]{40}$ ||
      ! $2 =~ ^sha256:[0-9a-f]{64}$ || ! $3 =~ ^sha256:[0-9a-f]{64}$ ]]; then
    echo "Usage: bash deploy/release.sh FULL_SHA BACKEND_PUSH_DIGEST WEB_PUSH_DIGEST PUBLIC_IPV4" >&2
    exit 1
fi
sha=$1
python3 -c '
import ipaddress, sys
ip = ipaddress.IPv4Address(sys.argv[1])
if not ip.is_global or ip.is_multicast or str(ip) != sys.argv[1]:
    sys.exit("Expected a public IPv4 address")
' "$4"

verify_push() {
    local image=$1 expected=$2 actual
    actual=$(docker buildx imagetools inspect "$image:$sha" |
        awk '$1 == "Digest:" {print $2}')
    if [[ "$actual" != "$expected" ]]; then
        echo "Refusing release. $image:$sha does not match the CI push digest." >&2
        exit 1
    fi
}

verify_push tonyyzzz/p5tc-backend "$2"
verify_push tonyyzzz/p5tc-web "$3"
printf 'RELEASE_SHA=%s\nBACKEND_DIGEST=%s\nWEB_DIGEST=%s\nPUBLIC_IP=%s\n' "$@"
