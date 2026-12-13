"use client";

import { useSelectedLayoutSegment } from "next/navigation";

const WITHOUT_HEADER = new Set(["app", "docs", "shop", "admin"]);

export default function ConditionalHeader({ children }) {
  const segment = useSelectedLayoutSegment();

  if (WITHOUT_HEADER.has(segment)) {
    return <></>;
  }

  return children;
}
