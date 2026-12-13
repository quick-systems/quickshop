#!/usr/bin/env bash
# Usage: sudo QS_PROXY_SECRET=... QS_ACME_EMAIL=you@example.com ./install.sh (see README.md)
set -euo pipefail

QS_PROXY_SECRET="${QS_PROXY_SECRET:-}"
QS_PROXY_HOST="${QS_PROXY_HOST:-domains.quickshop.kotelek.dev}"
QS_UPSTREAM_HOST="${QS_UPSTREAM_HOST:-quickshop.kotelek.dev}"
QS_ASK_URL="${QS_ASK_URL:-https://${QS_UPSTREAM_HOST}/api/domains/check}"
QS_ACME_EMAIL="${QS_ACME_EMAIL:-}"
QS_SSH_PORT="${QS_SSH_PORT:-22}"

fail() {
  echo "error: $*" >&2
  exit 1
}

[ "$(id -u)" -eq 0 ] || fail "run as root, for example: sudo QS_PROXY_SECRET=... ./install.sh"

[[ "$QS_PROXY_SECRET" =~ ^[A-Za-z0-9_-]{32,256}$ ]] ||
  fail "QS_PROXY_SECRET must be 32 to 256 characters of A-Z, a-z, 0-9, _ or - (use: openssl rand -hex 32) and equal CUSTOM_DOMAIN_PROXY_SECRET on Vercel"
host_re='^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$'
[[ "$QS_PROXY_HOST" =~ $host_re ]] || fail "QS_PROXY_HOST is not a hostname: $QS_PROXY_HOST"
[[ "$QS_UPSTREAM_HOST" =~ $host_re ]] || fail "QS_UPSTREAM_HOST is not a hostname: $QS_UPSTREAM_HOST"
[[ "$QS_ASK_URL" =~ ^https://[A-Za-z0-9.-]+(:[0-9]+)?/[A-Za-z0-9/._-]*$ ]] || fail "QS_ASK_URL must be an https URL without a query"
[ -z "$QS_ACME_EMAIL" ] || [[ "$QS_ACME_EMAIL" =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$ ]] || fail "QS_ACME_EMAIL is not an email address"
[[ "$QS_SSH_PORT" =~ ^[0-9]{1,5}$ ]] || fail "QS_SSH_PORT must be a port number"

# shellcheck disable=SC1091
. /etc/os-release
if [ "${ID:-}" != "ubuntu" ] || { [ "${VERSION_ID:-}" != "22.04" ] && [ "${VERSION_ID:-}" != "24.04" ]; }; then
  echo "warning: written for Ubuntu 22.04 and 24.04, this is ${PRETTY_NAME:-unknown}" >&2
fi

TEMPLATE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/Caddyfile"
[ -f "$TEMPLATE" ] || fail "Caddyfile not found next to install.sh"

echo "==> Installing Caddy from the official repository"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get install -y -q debian-keyring debian-archive-keyring apt-transport-https curl gnupg ufw
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' |
  gpg --batch --yes --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
chmod o+r /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
apt-get update -q
apt-get install -y -q caddy

echo "==> Writing /etc/caddy/Caddyfile"
install -d -o caddy -g caddy -m 0750 /var/log/caddy
rendered="$(mktemp)"
trap 'rm -f "$rendered"' EXIT
sed \
  -e 's|{\$QS_PROXY_SECRET}|'"$QS_PROXY_SECRET"'|g' \
  -e 's|{\$QS_PROXY_HOST}|'"$QS_PROXY_HOST"'|g' \
  -e 's|{\$QS_UPSTREAM_HOST}|'"$QS_UPSTREAM_HOST"'|g' \
  -e 's|{\$QS_UPSTREAM}|https://'"$QS_UPSTREAM_HOST"'|g' \
  -e 's|{\$QS_ASK_URL}|'"$QS_ASK_URL"'|g' \
  -e 's|{\$QS_ACME_EMAIL}|'"$QS_ACME_EMAIL"'|g' \
  "$TEMPLATE" > "$rendered"
[ -n "$QS_ACME_EMAIL" ] || sed -i '/^[[:space:]]*email[[:space:]]*$/d' "$rendered"
if grep -q '{\$QS_' "$rendered"; then fail "a placeholder was left in the Caddyfile"; fi
chown caddy:caddy "$rendered"
chmod 0600 "$rendered"
runuser -u caddy -- env HOME=/var/lib/caddy caddy validate --adapter caddyfile --config "$rendered" >/dev/null
install -o root -g caddy -m 0640 "$rendered" /etc/caddy/Caddyfile

echo "==> Opening ports 80 and 443 (SSH stays open on ${QS_SSH_PORT})"
ufw allow "${QS_SSH_PORT}/tcp" >/dev/null
ufw allow 80/tcp >/dev/null
ufw allow 443/tcp >/dev/null
ufw allow 443/udp >/dev/null
ufw --force enable >/dev/null

echo "==> Starting Caddy"
systemctl enable caddy >/dev/null 2>&1
if systemctl is-active --quiet caddy; then
  systemctl reload caddy
else
  systemctl start caddy
fi
systemctl is-active --quiet caddy || fail "Caddy did not start; see: journalctl -u caddy -n 50"

cat <<EOF

Done. Caddy $(caddy version | cut -d' ' -f1) is running.

Check it:
  curl -sS https://${QS_PROXY_HOST}/healthz        # ok (once DNS for ${QS_PROXY_HOST} points here)
  journalctl -u caddy -f                         # certificates and errors
  tail -f /var/log/caddy/custom-domains.log      # storefront requests

Outgoing IPv4 address of this server (use the public IP from your provider's panel if this one is private):
  $(ip -4 route get 1.1.1.1 2>/dev/null | awk '{for (i = 1; i < NF; i++) if ($i == "src") { print $(i + 1); exit }}')
EOF
