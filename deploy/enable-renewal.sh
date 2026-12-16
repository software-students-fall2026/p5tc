#!/bin/bash
# Run manually with the dedicated Certbot venv first on PATH.
set -euo pipefail
units=/opt/p5tc/current/deploy
systemd-analyze verify "$units"/p5tc-renew.{service,timer}
install -m 644 "$units"/p5tc-renew.{service,timer} /etc/systemd/system/
systemctl daemon-reload
certbot renew --cert-name p5tc --dry-run
systemctl start p5tc-renew.service
if [[ $(systemctl show --property=Result --value p5tc-renew.service) != success ]]; then
    echo "Renewal service verification failed." >&2
    exit 1
fi
systemctl enable --now p5tc-renew.timer
