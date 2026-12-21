import { NextResponse } from "next/server";

import { customDomainRoute, siteUrl } from "@/lib/custom-domain-server";
import { PAGE_HEADER } from "@/lib/page-address";

const NO_STORE = { "Cache-Control": "no-store", "Content-Type": "text/plain; charset=utf-8" };

export function notFoundResponse() {
  return new Response("Not found", { status: 404, headers: NO_STORE });
}

export async function customDomainResponse(request, domain, findShopId) {
  let shopId;
  try {
    shopId = await findShopId(domain);
  } catch (error) {
    console.error(`custom domain lookup failed: ${error?.code || error?.name || "error"}`);
    return new Response("Service unavailable", { status: 503, headers: NO_STORE });
  }
  if (!shopId) return notFoundResponse();

  const { pathname, search } = request.nextUrl;
  const route = customDomainRoute(pathname, shopId);
  switch (route.type) {
    case "next":
      return NextResponse.next();
    case "session":
      return NextResponse.json({}, { headers: { "Cache-Control": "no-store" } });
    case "main":
      return NextResponse.redirect(`${siteUrl()}${pathname}${search}`, 307);
    case "home":
      return NextResponse.redirect(`https://${domain}/${search}`, 308);
    case "rewrite": {
      const url = request.nextUrl.clone();
      url.pathname = route.pathname;
      // The root layout reads the storefront address from here to set the store's <html lang>.
      const headers = new Headers(request.headers);
      headers.set(PAGE_HEADER, `${route.pathname}${search}`);
      return NextResponse.rewrite(url, { request: { headers } });
    }
    default:
      return notFoundResponse();
  }
}
