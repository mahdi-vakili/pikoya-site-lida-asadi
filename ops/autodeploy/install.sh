#!/usr/bin/env bash
# One-time installer for the pull-based Git auto-deploy daemon.
# Run as root on the Arvan server from a checkout of the site repo:
#   git clone --depth 1 https://github.com/mahdi-vakili/pikoya-site-lida-asadi.git /tmp/pikoya-deploy
#   sudo bash /tmp/pikoya-deploy/ops/autodeploy/install.sh asadi
set -euo pipefail
SITE="${1:-asadi}"
REPO="${REPO:-https://github.com/mahdi-vakili/pikoya-site-lida-asadi.git}"
BRANCH="${BRANCH:-main}"
SUBDIR="${SUBDIR:-site}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

fail() { echo "ERROR: $*" >&2; exit 1; }
[ "$(id -u)" -eq 0 ] || fail "run as root (sudo)"
[ -f "$HERE/pikoya-git-deploy.py" ] || fail "pikoya-git-deploy.py not found next to installer"
[ -x /usr/local/bin/pikoya-deploy ] || fail "/usr/local/bin/pikoya-deploy is missing"
grep -qx "$SITE" /etc/pikoya-deploy/sites 2>/dev/null || fail "site '$SITE' is not in /etc/pikoya-deploy/sites"
DEPLOY_HOME="$(getent passwd deploy | cut -d: -f6)"
[ -n "$DEPLOY_HOME" ] || fail "no deploy user"
KEY="${KEY:-}"

install -m 0755 "$HERE/pikoya-git-deploy.py" /usr/local/bin/pikoya-git-deploy
install -d -o deploy -g deploy -m 755 /var/lib/pikoya-git-deploy
cat > /etc/pikoya-git-deploy.json <<EOF
{
  "poll_seconds": 5,
  "retry_seconds": 60,
  "sites": {
    "$SITE": {
      "repo": "$REPO",
      "branch": "$BRANCH",
      "subdir": "$SUBDIR",
      "key": "$KEY",
      "deploy_cmd": "/usr/local/bin/pikoya-deploy",
      "deploy_on_start": true
    }
  }
}
EOF
chmod 0644 /etc/pikoya-git-deploy.json
cat > /etc/systemd/system/pikoya-git-deploy.service <<'EOF'
[Unit]
Description=Pikoya Git auto-deploy (read-only GitHub poller)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=deploy
Group=deploy
Environment=PYTHONUNBUFFERED=1
ExecStart=/usr/bin/python3 /usr/local/bin/pikoya-git-deploy --config /etc/pikoya-git-deploy.json
Restart=always
RestartSec=5
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=full
ProtectHome=read-only
ReadWritePaths=/var/lib/pikoya-git-deploy /var/www /var/www/.releases

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable --now pikoya-git-deploy.service
sleep 3
systemctl --no-pager --full status pikoya-git-deploy.service | sed -n '1,14p' || true
echo
echo "Logs: journalctl -u pikoya-git-deploy -f"
echo "State: /var/lib/pikoya-git-deploy/state.json"
echo "Live marker: https://asadi.pikoya.ir/pikoya-release.txt"
