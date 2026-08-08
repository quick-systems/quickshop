"use client";

import { usePathname } from "next/navigation";

export default function ConditionalHeader({ children }) {
  const pathname = usePathname();

  // The dashboard and docs bring their own header, public storefronts are fully
  // themed by the seller, and the admin panel is not a page to advertise a way
  // out of - none should carry the marketing header.
  if (
    pathname.startsWith("/app") ||
    pathname.startsWith("/docs") ||
    pathname.startsWith("/shop/") ||
    pathname.startsWith("/admin")
  ) {
    return <></>;
  }

  return children;
}
