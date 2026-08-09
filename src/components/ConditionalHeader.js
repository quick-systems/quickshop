"use client";

import { usePathname } from "next/navigation";

export default function ConditionalHeader({ children }) {
  const pathname = usePathname();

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
