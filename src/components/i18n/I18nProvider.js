"use client";

// The quickshop dashboard is English only; this keeps quickpay's useT shape so shared components stay identical.
const english = Object.assign((text) => text, { lang: "en" });

export function useT() {
  return english;
}
