"use client";

import { useSelectedLayoutSegments } from "next/navigation";

import { focusRing, primaryButton } from "@/components/dash/ui";
import { useCookieChoice } from "@/components/legal/useCookieChoice";

const linkClass = `rounded font-bold text-purple-500 transition-colors duration-200 hover:text-white ${focusRing}`;

export default function CookieConsent({ version = null }) {
  const [first, second] = useSelectedLayoutSegments();
  if (first === "admin" || (first === "shop" && second === "theme-preview")) return null;
  return <CookieChoice version={version} />;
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
        <a href="/cookies?lang=en" className={linkClass}>
          cookie policy
        </a>
        .
      </p>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={() => choose(false)} className={`${primaryButton} qs-press`}>
          Reject analytics
        </button>
        <button type="button" onClick={() => choose(true)} className={`${primaryButton} qs-press`}>
          Accept analytics
        </button>
      </div>
    </div>
  );
}
