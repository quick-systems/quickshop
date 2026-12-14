"use client";
import { useState } from "react";
import { signIn, signOut, useSession } from 'next-auth/react';
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";

import { config } from '@fortawesome/fontawesome-svg-core';
import '@fortawesome/fontawesome-svg-core/styles.css';
config.autoAddCss = false;

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faHome, faBars, faXmark, faShop, faUser, faPenRuler, faBox, faGear, faTicket, faTag, faBagShopping, faChevronDown, faWallet, faLayerGroup, faBullhorn, faUsers } from "@fortawesome/free-solid-svg-icons";
import { faDiscord } from "@fortawesome/free-brands-svg-icons";
import { focusRing, labelClass } from "@/components/dash/ui";

const MAIN_LINKS = [
  { key: "shops", href: "/app", icon: faShop, label: "Shops" },
  { key: "wallet", href: "/app/wallet", icon: faWallet, label: "Wallet" },
  { key: "themes", href: "/app/themes", icon: faPenRuler, label: "Themes" },
  { key: "account", href: "/app/account", icon: faUser, label: "Account" },
];

const SHOP_LINKS = [
  { key: "homepage", suffix: "", icon: faHome, label: "Homepage" },
  { key: "orders", suffix: "/orders", icon: faBagShopping, label: "Orders" },
  { key: "products", suffix: "/products", icon: faBox, label: "Products" },
  { key: "categories", suffix: "/categories", icon: faLayerGroup, label: "Server modes" },
  { key: "setup", suffix: "/setup", icon: faGear, label: "Settings" },
  { key: "vouchers", suffix: "/vouchers", icon: faTicket, label: "Vouchers" },
  { key: "codes", suffix: "/codes", icon: faTag, label: "Promo codes" },
  { key: "motd", suffix: "/motd", icon: faBullhorn, label: "MOTD" },
  { key: "team", suffix: "/team", icon: faUsers, label: "Team" },
];

export default function HeaderWrapper() {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileMenuToggle, setProfileMenuToggle] = useState(false);
  const parts = (pathname || "").split("/");
  const shopId = pathname?.startsWith("/app/shop/") ? parts[3] : null;
  const section = parts.length === 4 ? "homepage" : parts[4];
  const activeShopMenu = shopId && SHOP_LINKS.some((link) => link.key === section) ? section : "";
  const activeMenu = shopId ? "shop"
    : pathname?.startsWith("/app/themes") ? "themes"
    : pathname?.startsWith("/app/wallet") ? "wallet"
    : pathname?.startsWith("/app/account") ? "account"
    : pathname?.startsWith("/app") ? "shops" : "";

  const closeAll = () => {
    setMenuOpen(false);
    setProfileMenuToggle(false);
  };

  const handleLoginBtn = () => {
    if (!session) {
      setMenuOpen(false);
      signIn("discord").then(() => {
        if (typeof window !== 'undefined') router.replace('/app');
      });
    } else {
      setProfileMenuToggle((open) => !open);
    }
  };

  const linkClass = (active) =>
    `flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-purple-500/60 ${
      active
        ? "border-purple-500/40 bg-purple/15 text-white"
        : "border-transparent text-white/60 hover:bg-white/5 hover:text-white"
    }`;

  return (
    <>
      <button
        onClick={() => setMenuOpen(true)}
        aria-label="Open menu"
        aria-expanded={menuOpen}
        className={`fixed top-4 left-4 z-[1000] flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-[#0d0d0f] text-lg text-white transition-[color,border-color,transform,opacity] duration-200 hover:border-purple-500/40 active:scale-95 md:hidden ${focusRing} ${
          menuOpen ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <FontAwesomeIcon icon={faBars} />
      </button>

      <div
        onClick={closeAll}
        className={`fixed inset-0 z-[998] bg-black/70 backdrop-blur-sm duration-300 md:hidden ${
          menuOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        className={`fixed top-0 left-0 z-[999] flex h-full w-64 flex-col border-r border-white/10 bg-[#0a0a0b] p-4 duration-300 ease-out md:translate-x-0 ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="relative mb-8 flex items-center justify-center">
          <Link onClick={closeAll} href="/" className={`rounded-xl ${focusRing}`}>
            <Image src="/logo.png" width={56} height={56} alt="quickshop home" />
          </Link>
          <button
            onClick={closeAll}
            aria-label="Close menu"
            className={`absolute right-0 flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-[#0d0d0f] text-white transition-colors duration-200 hover:border-purple-500/40 md:hidden ${focusRing}`}
          >
            <FontAwesomeIcon icon={faXmark} />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-6 overflow-y-auto">
          {shopId && (
            <nav aria-label="Shop" className="flex w-full flex-col gap-1">
              <p className={`px-4 pb-2 ${labelClass}`}>SHOP</p>
              {SHOP_LINKS.map((link) => (
                <Link
                  key={link.key}
                  onClick={closeAll}
                  href={`/app/shop/${shopId}${link.suffix}`}
                  aria-current={activeShopMenu === link.key ? "page" : undefined}
                  className={linkClass(activeShopMenu === link.key)}
                >
                  <FontAwesomeIcon
                    icon={link.icon}
                    fixedWidth
                    className={activeShopMenu === link.key ? "text-purple-500" : "text-white/40"}
                  />
                  {link.label}
                </Link>
              ))}
            </nav>
          )}

          <nav aria-label="Main" className="flex w-full flex-col gap-1">
            <p className={`px-4 pb-2 ${labelClass}`}>MENU</p>
            {MAIN_LINKS.map((link) => (
              <Link
                key={link.key}
                onClick={closeAll}
                href={link.href}
                aria-current={activeMenu === link.key ? "page" : undefined}
                className={linkClass(activeMenu === link.key)}
              >
                <FontAwesomeIcon
                  icon={link.icon}
                  fixedWidth
                  className={activeMenu === link.key ? "text-purple-500" : "text-white/40"}
                />
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="mt-4 w-full border-t border-white/5 pt-4">
          <button
            onClick={handleLoginBtn}
            aria-expanded={session ? profileMenuToggle : undefined}
            className={`flex w-full cursor-pointer items-center gap-3 rounded-xl border border-white/10 bg-[#0d0d0f] px-3 py-2.5 text-sm font-bold text-white transition-colors duration-200 hover:border-purple-500/40 ${focusRing}`}
          >
            {session ? (
              <>
                {session.user?.image ? (
                  <Image className="rounded-full" src={session.user.image} width={24} height={24} alt="" />
                ) : (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[11px] font-bold text-white/70" aria-hidden="true">
                    {(session.user?.name || "?").trim().charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="min-w-0 flex-1 truncate text-left">{session.user?.name}</span>
                <FontAwesomeIcon
                  icon={faChevronDown}
                  className={`text-xs text-white/40 transition-transform duration-300 motion-reduce:transition-none ${profileMenuToggle ? "rotate-180" : "rotate-0"}`}
                />
              </>
            ) : (
              <>
                <FontAwesomeIcon icon={faDiscord} /> Login
              </>
            )}
          </button>

          <div
            className={`grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 ease-out ${
              profileMenuToggle && session ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
            }`}
          >
            <div className="overflow-hidden">
              <button
                onClick={() => { closeAll(); signOut({ callbackUrl: '/' }); }}
                tabIndex={profileMenuToggle && session ? 0 : -1}
                className={`mt-2 w-full cursor-pointer rounded-xl border border-white/10 px-4 py-2.5 text-sm font-bold text-white/70 transition-colors duration-200 hover:border-red-500/40 hover:text-red-400 ${focusRing}`}
              >
                Log out
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
