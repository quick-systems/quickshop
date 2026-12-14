"use client";
import Image from "next/image";
import Link from "next/link";

import { useLegalPublished } from "@/components/legal/LegalFlag";

const focusRing = "outline-none focus-visible:ring-2 focus-visible:ring-purple-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-black";

const FOOTER_LINKS = [
  { href: "/", label: "Homepage" },
  { href: "/#features", label: "Features" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/docs", label: "Documentation" },
  { href: "/app", label: "Dashboard" },
  { href: "https://status.kotelek.dev", label: "Status" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
];

const LEGAL_V2_LINKS = [
  { href: "/seller-terms", label: "Seller terms" },
  { href: "/cookies", label: "Cookies" },
  { href: "/dpa", label: "Data processing" },
];

export default function FooterWrapper() {
  const links = useLegalPublished() ? [...FOOTER_LINKS, ...LEGAL_V2_LINKS] : FOOTER_LINKS;
  return (
    <footer className="footer w-full border-t border-white/10 bg-black">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-14 md:flex-row md:items-start md:justify-between">
        <div>
          <Image src="/logo.png" width={56} height={56} alt="quickshop logo" />
          <p className="mt-5 max-w-xs text-sm font-medium text-white/50">
            Free item shops for game servers, starting with Minecraft. Payments handled by Stripe, delivery handled by us.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-x-10 gap-y-2 sm:flex sm:flex-wrap sm:gap-x-8">
          {links.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className={`w-fit rounded text-sm font-semibold text-white/50 transition-colors duration-200 hover:text-white ${focusRing}`}
            >
              {link.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="border-t border-white/5 px-6 py-6">
        <p className="text-center text-sm font-medium text-white/50">
          Copyright &copy; 2024-{new Date().getFullYear()}{" "}
          <Link
            href="https://kotelek.dev"
            target="_blank"
            rel="noopener noreferrer"
            className={`rounded font-bold text-purple-500 transition-colors duration-200 hover:text-white ${focusRing}`}
          >
            xKotelek
          </Link>
        </p>
        <p className="mt-2 text-center text-xs font-medium text-white/50">
          Not an official Minecraft product. Not approved by or associated with Mojang or Microsoft.
        </p>
      </div>
    </footer>
  );
}
