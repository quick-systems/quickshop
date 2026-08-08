"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";

const KEY = "qs-cookie-consent";

/** Minimal cookie notice. quickshop only uses essential (sign-in) cookies. */
export default function CookieConsent() {
  const [show, setShow] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    try {
      if (!localStorage.getItem(KEY)) setShow(true);
    } catch {
      // localStorage blocked (private mode) - just don't nag.
    }
  }, []);

  // The admin panel is not a public page and has no visitor to consent, so the
  // banner would only sit on top of the numbers it exists to show.
  if (pathname.startsWith("/admin")) return null;

  const accept = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      // ignore
    }
    setShow(false);
  };

  if (!show) return null;

  return (
    <div className="fixed inset-x-4 bottom-4 z-[9998] mx-auto max-w-md rounded-2xl border border-white/10 bg-[#0d0d0f] p-4 shadow-2xl">
      <p className="text-sm font-medium text-white/70">
        We use essential cookies to keep you signed in and improve quickshop. See our{" "}
        <Link href="/privacy" className="font-bold text-purple-500 hover:text-white">
          privacy policy
        </Link>
        .
      </p>
      <div className="mt-3 flex justify-end">
        <button
          onClick={accept}
          className="cursor-pointer rounded-xl bg-purple px-5 py-2 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
