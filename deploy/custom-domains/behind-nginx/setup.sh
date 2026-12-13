#!/usr/bin/env bash
# Puts Caddy (with layer4) in front of the existing nginx on :443 so custom shop
# domains get on-demand TLS while every *.kotelek.dev site keeps running on nginx.
# Usage: sudo bash setup.sh   (asks for the proxy secret, the CUSTOM_DOMAIN_PROXY_SECRET value from Vercel)
set -Eeuo pipefail

[ "$(id -u)" -eq 0 ] || { echo "Run with sudo."; exit 1; }
if [ -z "${QS_PROXY_SECRET:-}" ] && [ -f /etc/caddy-qs/env ]; then
  QS_PROXY_SECRET="$(sed -n 's/^QS_PROXY_SECRET=//p' /etc/caddy-qs/env)"
  [ -n "$QS_PROXY_SECRET" ] && echo "Using the proxy secret saved in /etc/caddy-qs/env."
fi
if [ -z "${QS_PROXY_SECRET:-}" ]; then
  read -rsp "CUSTOM_DOMAIN_PROXY_SECRET: " QS_PROXY_SECRET </dev/tty; echo
fi
[ "${#QS_PROXY_SECRET}" -ge 16 ] || { echo "The secret looks too short."; exit 1; }

HERE="$(cd "$(dirname "$0")" && pwd)"
NGINX_TLS_PORT=18443
CADDY_PORTS=(19080 19443)
PROXY_HOST=domains.quickshop.kotelek.dev
STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP="/root/qs-domains-backup-$STAMP"
CHANGED=0

[ -x "$HERE/caddy" ] || { echo "Missing $HERE/caddy (Caddy built with github.com/mholt/caddy-l4)."; exit 1; }
"$HERE/caddy" list-modules | grep -q '^layer4' || { echo "$HERE/caddy has no layer4 module."; exit 1; }
for p in "$NGINX_TLS_PORT" "${CADDY_PORTS[@]}"; do
  if ss -ltnH | awk '{print $4}' | grep -qE ":$p\$"; then echo "Port $p is already in use."; exit 1; fi
done
grep -qE 'include\s+/etc/nginx/conf.d/\*\.conf' /etc/nginx/nginx.conf || { echo "nginx.conf does not include conf.d/*.conf"; exit 1; }

mapfile -t SITES < <(for l in /etc/nginx/sites-enabled/*; do readlink -f "$l"; done)
mapfile -t HOSTS < <(grep -hoE '^\s*server_name\s+[^;]+' "${SITES[@]}" | awk '{for (i = 2; i <= NF; i++) print $i}' | grep -E '\.kotelek\.dev$' | sort -u)

probe() {
  for h in "${HOSTS[@]}"; do
    printf '%s %s\n' "$h" "$(curl -sk -o /dev/null -w '%{http_code}' --max-time 15 --resolve "$h:443:127.0.0.1" "https://$h/" || true)"
  done
}

echo "== Sites before the change"
probe | tee /tmp/qs-domains-before.txt

rollback() {
  [ "$CHANGED" -eq 1 ] || exit 1
  echo "!! Something failed, rolling back"
  systemctl disable --now caddy-qs 2>/dev/null || true
  rm -rf /etc/nginx && cp -a "$BACKUP/nginx" /etc/nginx
  nginx -t && systemctl reload nginx || systemctl restart nginx
  echo "Rolled back. Backup kept at $BACKUP"
  exit 1
}
trap rollback ERR

mkdir -p "$BACKUP"
cp -a /etc/nginx "$BACKUP/nginx"
CHANGED=1

echo "== Installing Caddy"
install -m 0755 "$HERE/caddy" /usr/local/bin/caddy-qs
id caddyqs >/dev/null 2>&1 || useradd --system --home /var/lib/caddy-qs --shell /usr/sbin/nologin caddyqs
install -d -o caddyqs -g caddyqs -m 0750 /var/lib/caddy-qs /var/log/caddy-qs
install -d -m 0750 /etc/caddy-qs
install -m 0644 "$HERE/Caddyfile" /etc/caddy-qs/Caddyfile
umask 077
printf 'QS_PROXY_SECRET=%s\n' "$QS_PROXY_SECRET" > /etc/caddy-qs/env
umask 022
chgrp caddyqs /etc/caddy-qs /etc/caddy-qs/env && chmod 0640 /etc/caddy-qs/env
set -a; . /etc/caddy-qs/env; set +a
/usr/local/bin/caddy-qs validate --config /etc/caddy-qs/Caddyfile --adapter caddyfile
# validate runs as root and creates the log file, the service runs as caddyqs
chown -R caddyqs:caddyqs /var/log/caddy-qs /var/lib/caddy-qs

cat > /etc/systemd/system/caddy-qs.service <<'UNIT'
[Unit]
Description=quickshop custom-domain proxy (Caddy)
After=network-online.target nginx.service
Wants=network-online.target

[Service]
Type=notify
User=caddyqs
Group=caddyqs
EnvironmentFile=/etc/caddy-qs/env
Environment=XDG_DATA_HOME=/var/lib/caddy-qs XDG_CONFIG_HOME=/var/lib/caddy-qs
ExecStart=/usr/local/bin/caddy-qs run --config /etc/caddy-qs/Caddyfile --adapter caddyfile
ExecReload=/usr/local/bin/caddy-qs reload --config /etc/caddy-qs/Caddyfile --adapter caddyfile --force
AmbientCapabilities=CAP_NET_BIND_SERVICE
CapabilityBoundingSet=CAP_NET_BIND_SERVICE
NoNewPrivileges=true
ProtectSystem=full
PrivateTmp=true
Restart=on-failure
LimitNOFILE=1048576

[Install]
WantedBy=multi-user.target
UNIT

echo "== Moving nginx TLS to 127.0.0.1:$NGINX_TLS_PORT"
for f in "${SITES[@]}"; do
  sed -i -E \
    -e 's/^([[:space:]]*)listen \[::\]:443[^;]*;.*$/\1# [::]:443 is served by caddy-qs/' \
    -e "s/^([[:space:]]*)listen 443([^;]*);/\1listen 127.0.0.1:$NGINX_TLS_PORT\2 proxy_protocol;/" \
    "$f"
done
cat > /etc/nginx/conf.d/qs-realip.conf <<CONF
set_real_ip_from 127.0.0.1;
real_ip_header proxy_protocol;
CONF
cat > /etc/nginx/sites-available/qs-custom-domains <<'CONF'
# Plain HTTP for custom shop domains goes to caddy-qs (redirect to HTTPS and ACME challenges).
server {
    listen 80;
    listen [::]:80;
    server_name domains.quickshop.kotelek.dev ~^(?!(?:.+\.)?kotelek\.dev$).+$;

    location / {
        proxy_pass http://127.0.0.1:19080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
    }
}
CONF
ln -sf /etc/nginx/sites-available/qs-custom-domains /etc/nginx/sites-enabled/qs-custom-domains
nginx -t

echo "== Switching :443 to caddy-qs"
systemctl daemon-reload
systemctl reload nginx
for _ in $(seq 1 20); do ss -ltnH | awk '{print $4}' | grep -qE '(0\.0\.0\.0|\[::\]|\*):443$' || break; sleep 0.5; done
systemctl enable --now caddy-qs

echo "== Sites after the change"
for _ in $(seq 1 30); do probe > /tmp/qs-domains-after.txt; diff -q /tmp/qs-domains-before.txt /tmp/qs-domains-after.txt >/dev/null && break; sleep 2; done
cat /tmp/qs-domains-after.txt
diff /tmp/qs-domains-before.txt /tmp/qs-domains-after.txt

echo "== Waiting for the $PROXY_HOST certificate"
ok=0
for _ in $(seq 1 45); do
  if [ "$(curl -s --max-time 10 --resolve "$PROXY_HOST:443:127.0.0.1" "https://$PROXY_HOST/healthz" || true)" = "ok" ]; then ok=1; break; fi
  sleep 4
done
[ "$ok" -eq 1 ]

trap - ERR
echo
echo "Done. Every site answers as before and https://$PROXY_HOST/healthz is ok."
echo "Backup of the old nginx config: $BACKUP"
echo "Logs: journalctl -u caddy-qs -f   and   /var/log/caddy-qs/"
