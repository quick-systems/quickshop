"use client";

import { useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";

import { useCookieChoice } from "@/components/legal/useCookieChoice";

const KEY = "qs-cookie-consent";

function readConsent() {
  try { return !localStorage.getItem(KEY); } catch { return false; }
}
function subscribe(onChange) {
  window.addEventListener("storage", onChange);
  window.addEventListener("qs-consent-change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("qs-consent-change", onChange);
  };
}
const serverConsent = () => false;

export default function CookieConsent({ choice = false, version = null }) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin") || pathname.startsWith("/shop/theme-preview/")) return null;
  return choice ? <CookieChoice version={version} /> : <CookieNotice />;
}

function CookieChoice({ version }) {
  const { ready, choice, choose } = useCookieChoice(version);
  if (!ready || choice) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookie choice"
      className="fixed inset-x-4 bottom-4 z-[9998] mx-auto max-w-md rounded-2xl border border-white/10 bg-[#0d0d0f] p-4 shadow-2xl"
    >
      <p className="text-sm font-medium text-white/70">
        We use essential cookies to keep you signed in. With your consent we also use Vercel Analytics to count visits.
        Nothing is loaded for analytics until you accept. See the{" "}
        <Link href="/cookies?lang=en" className="font-bold text-purple-500 hover:text-white">
          cookie policy
        </Link>
        .
      </p>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={() => choose(false)}
          className="cursor-pointer rounded-xl bg-purple px-5 py-2 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500"
        >
          Reject analytics
        </button>
        <button
          type="button"
          onClick={() => choose(true)}
          className="cursor-pointer rounded-xl bg-purple px-5 py-2 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500"
        >
          Accept analytics
        </button>
      </div>
    </div>
  );
}

function CookieNotice() {
  const show = useSyncExternalStore(subscribe, readConsent, serverConsent);

  const accept = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
    }
    window.dispatchEvent(new Event("qs-consent-change"));
  };

  if (!show) return null;

  return (
    <div className="fixed inset-x-4 bottom-4 z-[9998] mx-auto max-w-md rounded-2xl border border-white/10 bg-[#0d0d0f] p-4 shadow-2xl">
      <p className="text-sm font-medium text-white/70">
        We only use essential cookies to keep you signed in. See our{" "}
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
