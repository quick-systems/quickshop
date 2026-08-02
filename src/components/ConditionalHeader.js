"use client";

import { usePathname } from "next/navigation";

export default function ConditionalHeader({ children }) {
  const pathname = usePathname();

  // The dashboard and docs bring their own header, and public storefronts are
  // fully themed by the seller - none should carry the marketing header.
  if (
    pathname.startsWith("/app") ||
    pathname.startsWith("/docs") ||
    pathname.startsWith("/shop/")
  ) {
    return <></>;
  }

  return children;
}
