"use client";

import { usePathname } from "next/navigation";

export default function ConditionalHeader({ children }) {
  const pathname = usePathname();

  if (pathname.startsWith("/app")) {
    return <></>;
  }

  return children;
}
