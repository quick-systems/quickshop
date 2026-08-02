"use client";
import Image from "next/image";
import Link from "next/link";

const FOOTER_LINKS = [
  { href: "/", label: "Homepage" },
  { href: "/#features", label: "Features" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/docs", label: "Documentation" },
  { href: "/app", label: "Dashboard" },
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
];

export default function FooterWrapper() {
  return (
    <footer className="footer w-full border-t border-white/10 bg-black">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 py-14 md:flex-row md:items-start md:justify-between">
        <div>
          <Image src="/logo.png" width={56} height={56} alt="quickshop logo" />
          <p className="mt-5 max-w-xs text-sm font-medium text-white/40">
            Free item shops for game servers, starting with Minecraft. Payments handled by Stripe, delivery handled by us.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-x-10 gap-y-2 sm:flex sm:flex-wrap sm:gap-x-8">
          {FOOTER_LINKS.map((link) => (
            <Link
              key={link.label}
              href={link.href}
              className="text-sm font-semibold text-white/50 transition-colors duration-200 hover:text-white"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </div>

      <div className="border-t border-white/5 px-6 py-6">
        <p className="text-center text-sm font-medium text-white/40">
          Copyright &copy; 2024-{new Date().getFullYear()}{" "}
          <Link
            href="https://kotelek.dev"
            target="_blank"
            className="font-bold text-purple-500 transition-colors duration-200 hover:text-white"
          >
            xKotelek
          </Link>
        </p>
      </div>
    </footer>
  );
}
