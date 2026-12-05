import { NextResponse } from "next/server";

import { sameOrigin } from "@/lib/same-origin";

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

export function proxy(request) {
  if (!UNSAFE_METHODS.has(request.method)) return NextResponse.next();
  const { pathname } = request.nextUrl;
  if (CROSS_SITE_ROUTES.some((route) => route.test(pathname))) return NextResponse.next();
  if (!hasSessionCookie(request) || sameOrigin(request)) return NextResponse.next();
  return NextResponse.json({ error: true, message: "Cross-site request blocked" }, { status: 403 });
}

export const config = {
  matcher: ["/api/:path*"],
};
