# Custom domain proxy

A small Ubuntu server running [Caddy](https://caddyserver.com) that lets Pro
and Network sellers open their store on their own domain. Caddy gets a certificate for each
seller domain on the first visit (on-demand TLS), but only after quickshop's
`GET /api/domains/check?domain=...` says the domain is verified and its shop is
allowed to use it. It then proxies the request to `https://quickshop.kotelek.dev`
with:

| Header | Value |
|---|---|
| `Host` | `quickshop.kotelek.dev` |
| `X-QS-Custom-Domain` | the seller's domain |
| `X-QS-Client-IP` | the buyer's IP |
| `X-QS-Proxy-Secret` | the shared secret, which quickshop checks before trusting the other two |

Nothing changes on Vercel's side apart from the environment variables below; no
domains are added to the Vercel project.

Files:

- `Caddyfile`: the template. `{$QS_...}` are filled in by `install.sh`.
- `install.sh`: installs Caddy from the official apt repository, writes
  `/etc/caddy/Caddyfile`, opens ports 80 and 443 with ufw and enables the
  `caddy` systemd service. Safe to run again.
- `behind-nginx/`: the variant for a server where nginx already serves other
  sites on 80 and 443. See [Server that already runs nginx](#server-that-already-runs-nginx).

## What you need

- An Ubuntu 22.04 or 24.04 server with a public IPv4 address (1 vCPU and 1 GB
  RAM are plenty), root or sudo, and nothing else listening on ports 80 and 443.
- If your provider has its own firewall (Hetzner, AWS, OVH and so on), allow
  TCP 80, TCP 443 and UDP 443 there too.

## 1. Pick the secret

```bash
openssl rand -hex 32
```

Keep it in your password manager. The same value goes to Vercel and the server.

## 2. DNS for the proxy host

At the DNS provider of `kotelek.dev`:

| Type | Name | Value | TTL |
|---|---|---|---|
| A | `domains.quickshop` | the server's public IPv4 | 300 |
| AAAA | `domains.quickshop` | the server's public IPv6, only if it has one and port 443 is open on it | 300 |

If `kotelek.dev` is on Cloudflare, set these records to **DNS only** (grey
cloud). Check with `dig +short domains.quickshop.kotelek.dev`.

## 3. Environment variables on Vercel

In the quickshop project, Settings, Environment Variables, Production:

| Variable | Value |
|---|---|
| `CUSTOM_DOMAIN_PROXY_SECRET` | the secret from step 1 |
| `CUSTOM_DOMAIN_PROXY_IP` | the server's public IPv4, plus `,<IPv6>` if you added the AAAA record |
| `CUSTOM_DOMAIN_PROXY_HOST` | only if you use a host other than `domains.quickshop.kotelek.dev` |
| `CUSTOM_DOMAINS_BASIC` | `1` only when you want Free shops to have custom domains too |

Or from a terminal in the quickshop repo:

```bash
vercel env add CUSTOM_DOMAIN_PROXY_SECRET production
vercel env add CUSTOM_DOMAIN_PROXY_IP production
```

Then redeploy production (Deployments, the latest production deployment,
Redeploy). Environment changes only reach new deployments. Until
`CUSTOM_DOMAIN_PROXY_SECRET` is set the feature is off: the dashboard hides the
Custom domain section, the docs do not mention it, the ask endpoint answers 404
and the `X-QS-*` headers are ignored.

One-click setup for sellers on Cloudflare (Domain Connect) has its own key and
onboarding steps in [`../domain-connect/README.md`](../domain-connect/README.md).

## 4. Install on the server

```bash
sudo apt-get update && sudo apt-get install -y git
git clone --depth 1 https://github.com/quick-systems/quickshop.git ~/quickshop
cd ~/quickshop/deploy/custom-domains
sudo QS_PROXY_SECRET='<secret from step 1>' QS_ACME_EMAIL='you@example.com' ./install.sh
```

Settings `install.sh` reads:

| Variable | Default | |
|---|---|---|
| `QS_PROXY_SECRET` | none, required | Same as `CUSTOM_DOMAIN_PROXY_SECRET`. 32 to 256 characters of `A-Z a-z 0-9 _ -`. |
| `QS_ACME_EMAIL` | none | Contact address for the Let's Encrypt account. Optional. |
| `QS_PROXY_HOST` | `domains.quickshop.kotelek.dev` | The host sellers point their CNAME at. |
| `QS_UPSTREAM_HOST` | `quickshop.kotelek.dev` | Where requests go. |
| `QS_ASK_URL` | `https://<QS_UPSTREAM_HOST>/api/domains/check` | Caddy's on-demand TLS check. |
| `QS_SSH_PORT` | `22` | Kept open when ufw is enabled, so you are not locked out. |

The script prints the server's outgoing IPv4 at the end; compare it with the A
record from step 2.

## 5. Verify

On any machine:

```bash
# The proxy host has its own certificate and answers
curl -sS https://domains.quickshop.kotelek.dev/healthz
# -> ok
```

Then connect a test domain you own (not under kotelek.dev, which is reserved)
to a Pro or Network shop: Settings, Custom domain, add for example `shop.example.com`,
create the CNAME and TXT records shown, and click Check DNS until it says Live.

```bash
# quickshop approves the certificate
curl -s -o /dev/null -w '%{http_code}\n' 'https://quickshop.kotelek.dev/api/domains/check?domain=shop.example.com'
# -> 200 (404 means not verified, not on Pro or Network, or the secret is not set on Vercel)

# The store opens through the proxy
curl -sS -o /dev/null -w '%{http_code} %{ssl_verify_result}\n' https://shop.example.com/
# -> 200 0

# Vercel has the same secret as the server: run this on the server
SECRET=$(sudo grep -oP 'X-QS-Proxy-Secret "\K[^"]+' /etc/caddy/Caddyfile)
curl -s -o /dev/null -w '%{http_code}\n' -H 'X-QS-Custom-Domain: shop.example.com' -H "X-QS-Proxy-Secret: $SECRET" https://quickshop.kotelek.dev/
# -> 200
curl -s -o /dev/null -w '%{http_code}\n' -H 'X-QS-Custom-Domain: shop.example.com' -H 'X-QS-Proxy-Secret: wrong' https://quickshop.kotelek.dev/
# -> 404
```

Logs:

```bash
journalctl -u caddy -f                      # certificates, ask results, upstream errors
sudo tail -f /var/log/caddy/custom-domains.log
```

## Server that already runs nginx

`behind-nginx/` is what runs in production: one home server whose nginx
already serves several `*.kotelek.dev` sites. Caddy, built with the
[layer4](https://github.com/mholt/caddy-l4) module, takes port 443 and routes
each connection by its TLS server name without decrypting it:

| Server name | Goes to |
|---|---|
| `domains.quickshop.kotelek.dev` | Caddy on `127.0.0.1:19443` |
| `kotelek.dev`, `*.kotelek.dev` | nginx, moved to `127.0.0.1:18443` |
| anything else | Caddy on `127.0.0.1:19443`, on-demand TLS |

Both hops carry PROXY protocol v2, so nginx and Caddy still log the real client
IP. nginx keeps port 80 for certbot; a catch-all server block hands plain HTTP
for other hosts to Caddy on `127.0.0.1:19080` (HTTP-01 challenges and the
redirect to HTTPS).

Build Caddy on any machine with Go (cross-compiling from macOS works):

```bash
go install github.com/caddyserver/xcaddy/cmd/xcaddy@latest
GOOS=linux GOARCH=amd64 CGO_ENABLED=0 "$(go env GOPATH)/bin/xcaddy" build \
  --with github.com/mholt/caddy-l4 --output caddy
scp caddy behind-nginx/Caddyfile behind-nginx/setup.sh server:~/qs-domains/
```

Then on the server, inside tmux:

```bash
sudo bash ~/qs-domains/setup.sh   # asks for CUSTOM_DOMAIN_PROXY_SECRET
```

`setup.sh` backs up `/etc/nginx`, records the HTTP status of every
`*.kotelek.dev` site, installs Caddy as the `caddy-qs` service (user `caddyqs`,
config in `/etc/caddy-qs`), moves nginx's TLS listeners to `127.0.0.1:18443`
with `proxy_protocol`, and waits for the proxy host certificate. If any site
answers differently afterwards, or the certificate does not arrive, it restores
nginx and disables `caddy-qs`; a second run after such a rollback reuses the
secret saved in `/etc/caddy-qs/env`. Change `kotelek.dev` in both files if your
sites live elsewhere.

On Ubuntu 26.04 (OpenSSL 3.5) behind Cloudflare, also add
`/etc/nginx/conf.d/tls-groups.conf`:

```nginx
ssl_ecdh_curve "X25519MLKEM768:X25519:prime256v1/secp384r1";
```

OpenSSL 3.5 prefers the post-quantum X25519MLKEM768 group. Cloudflare's
connections to the origin list it but only send an X25519 key share, so the
server asks for a second ClientHello, which fails with `bad cipher` and
Cloudflare shows error 525. With the groups in one preference tuple the server
uses the share it already has.

Logs: `journalctl -u caddy-qs -f` and `/var/log/caddy-qs/custom-domains.log`.
This variant has no upstream health checks. To update Caddy, rebuild the binary,
then `sudo install -m 0755 caddy /usr/local/bin/caddy-qs && sudo systemctl
restart caddy-qs`. To rotate the secret, change `QS_PROXY_SECRET` in
`/etc/caddy-qs/env` instead of running `install.sh`, then restart `caddy-qs`.

## Rotating the secret

Without downtime:

1. `openssl rand -hex 32` for the new secret.
2. On Vercel set `CUSTOM_DOMAIN_PROXY_SECRET_PREVIOUS` to the old secret and
   `CUSTOM_DOMAIN_PROXY_SECRET` to the new one, then redeploy. Both are accepted
   now.
3. On the server run `install.sh` again with `QS_PROXY_SECRET='<new secret>'`.
   It rewrites the Caddyfile and reloads Caddy without dropping connections.
4. On Vercel delete `CUSTOM_DOMAIN_PROXY_SECRET_PREVIOUS` and redeploy.

If the secret leaked, do the same but skip `_PREVIOUS`: custom domains answer
404 for the minute between the Vercel deploy and the server reload.

## Limits

- **Certificate issuance.** quickshop's ask endpoint approves at most 60
  certificates a minute per caller (Caddy has its own budget), and only for
  verified domains of open Pro and Network shops, so random hostnames pointed at the server never get one. Caddy 2.8
  and later removed the `interval` and `burst` options of `on_demand_tls` (a
  Caddyfile that still has them fails to load), which is why the global limit
  lives in the ask endpoint. Let's Encrypt adds its own limits: 300 new orders
  per account every 3 hours and 50 certificates per registered domain a week.
- **One server.** If it is down, custom domains are down; quickshop links keep
  working. Caddy checks `/api/health` every 30 seconds, stops proxying after 3
  failures in a row and resumes on the first success.
- **Vercel sees one IP.** All buyer traffic on custom domains reaches Vercel from
  this server. quickshop's own rate limits use `X-QS-Client-IP`, but if you add
  Vercel Firewall rate limits or Attack Challenge Mode, exempt this server's IP.
- **Vercel's DDoS mitigation challenges the proxy.** Every buyer on every custom
  domain arrives from this one IP with the proxy's TLS fingerprint, so once
  custom-domain traffic grows, Vercel's automatic DDoS mitigation reads it as one
  very busy client and starts challenging it. Buyers then get a challenge page or
  errors instead of the store; this happened in production. The fix is a System
  Bypass rule for the proxy IP on the quickshop project (Pro plan). In the
  dashboard: the quickshop project, Firewall, Configure, System Bypass Rules, add
  the server's IPv4 (and its IPv6 if it has one). Or from the quickshop repo:

  ```bash
  vercel firewall system-bypass add <proxy IPv4> --notes "custom domain proxy" --yes
  vercel firewall system-bypass list
  ```

  It takes effect immediately and only skips Vercel's platform mitigations; any
  WAF custom rules still apply, so keep them from matching this IP too.
- **Request size.** Request bodies over 1 MB are refused at the proxy; storefront
  requests are far smaller.
- **Root domains** need `CUSTOM_DOMAIN_PROXY_IP` (or an A record on the proxy
  host that quickshop can resolve). Without an IP the dashboard offers
  subdomains only.
- **Logs** hold buyers' IP addresses. They roll at 50 MB and are kept 30 days.
- **State** lives in `/var/lib/caddy` (certificates and the ACME account). Losing
  it only means certificates are issued again on the next visits.
- **Upgrades.** Caddy updates with the system: `sudo apt-get update && sudo
  apt-get upgrade caddy`.
