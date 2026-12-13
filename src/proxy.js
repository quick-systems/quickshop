import { NextResponse } from "next/server";

import { sameOrigin } from "@/lib/same-origin";
import { readProxyHeaders } from "@/lib/custom-domain-server";
import { customDomainResponse, notFoundResponse } from "@/lib/custom-domain-proxy";

const SESSION_COOKIES = ["next-auth.session-token", "__Secure-next-auth.session-token"];

const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const CROSS_SITE_ROUTES = [
  /^\/api\/auth(\/|$)/,
  /^\/api\/plugin(\/|$)/,
  /^\/api\/webhooks(\/|$)/,
  /^\/api\/storefront\/[^/]+\/(checkout|redeem)\/?$/,
];

function hasSessionCookie(request) {
  return request.cookies
    .getAll()
    .some(({ name }) => SESSION_COOKIES.some((cookie) => name === cookie || name.startsWith(`${cookie}.`)));
}

async function findShopId(domain) {
  const { servingShopId } = await import("@/lib/custom-domain-db");
  return servingShopId(domain);
}

export function proxy(request) {
  const proxied = readProxyHeaders(request.headers);
  if (proxied) return proxied.trusted ? customDomainResponse(request, proxied.domain, findShopId) : notFoundResponse();
  if (!UNSAFE_METHODS.has(request.method)) return NextResponse.next();
  const { pathname } = request.nextUrl;
  if (CROSS_SITE_ROUTES.some((route) => route.test(pathname))) return NextResponse.next();
  if (!hasSessionCookie(request) || sameOrigin(request)) return NextResponse.next();
  return NextResponse.json({ error: true, message: "Cross-site request blocked" }, { status: 403 });
}

export const config = {
  matcher: ["/api/:path*", { source: "/:path*", has: [{ type: "header", key: "x-qs-custom-domain" }] }],
};
