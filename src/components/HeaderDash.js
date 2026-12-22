"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { signIn, signOut, useSession } from 'next-auth/react';
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";

import { config } from '@fortawesome/fontawesome-svg-core';
import '@fortawesome/fontawesome-svg-core/styles.css';
config.autoAddCss = false;

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faAnglesLeft, faAnglesRight, faHome, faBars, faXmark, faShop, faUser, faPenRuler, faBox, faGear, faPalette, faTicket, faTag, faBagShopping, faChevronDown, faWallet, faLayerGroup, faBullhorn, faUsers, faChartColumn, faWandMagicSparkles, faNetworkWired, faServer, faLock } from "@fortawesome/free-solid-svg-icons";
import { faDiscord } from "@fortawesome/free-brands-svg-icons";
import { Badge, focusRing, labelClass } from "@/components/dash/ui";
import LanguageToggle from "@/components/home/LanguageToggle";
import { useT } from "@/components/i18n/I18nProvider";
import { msg } from "@/lib/msg";
import { planAllows } from "@/lib/plans";

const MAIN_LINKS = [
  { key: "shops", href: "/app", icon: faShop, label: msg("Shops") },
  { key: "network", href: "/app/network", icon: faNetworkWired, label: msg("Network"), feature: "networkManagement" },
  { key: "wallet", href: "/app/wallet", icon: faWallet, label: msg("Wallet") },
  { key: "themes", href: "/app/themes", icon: faPenRuler, label: msg("Themes") },
  { key: "account", href: "/app/account", icon: faUser, label: msg("Account") },
];

const SHOP_LINKS = [
  { key: "homepage", suffix: "", icon: faHome, label: msg("Homepage") },
  { key: "orders", suffix: "/orders", icon: faBagShopping, label: msg("Orders") },
  { key: "reports", suffix: "/reports", icon: faChartColumn, label: msg("Reports") },
  { key: "products", suffix: "/products", icon: faBox, label: msg("Products") },
  { key: "categories", suffix: "/categories", icon: faLayerGroup, label: msg("Server modes") },
  { key: "servers", suffix: "/servers", icon: faServer, label: msg("Servers") },
  { key: "look", suffix: "/look", icon: faPalette, label: msg("Look") },
  { key: "setup", suffix: "/setup", icon: faGear, label: msg("Settings") },
  { key: "vouchers", suffix: "/vouchers", icon: faTicket, label: msg("Vouchers") },
  { key: "codes", suffix: "/codes", icon: faTag, label: msg("Promo codes") },
  { key: "motd", suffix: "/motd", icon: faBullhorn, label: msg("MOTD") },
  { key: "widgets", suffix: "/widgets", icon: faWandMagicSparkles, label: msg("Widgets") },
  { key: "team", suffix: "/team", icon: faUsers, label: msg("Team") },
];

// The sidebar can be collapsed to an icon rail on desktop. The choice is kept per browser and
// mirrored on <html data-dash-side>, which the page paddings read (see globals.css).
const SIDE_KEY = "qs-dash-side";
const SIDE_EVENT = "qs-dash-side";

function subscribeSide(callback) {
  window.addEventListener(SIDE_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(SIDE_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

const sideCollapsed = () => document.documentElement.dataset.dashSide === "collapsed";

function setSideCollapsed(collapsed) {
  document.documentElement.dataset.dashSide = collapsed ? "collapsed" : "open";
  try {
    localStorage.setItem(SIDE_KEY, collapsed ? "collapsed" : "open");
  } catch {}
  window.dispatchEvent(new Event(SIDE_EVENT));
}

export default function HeaderWrapper() {
  const t = useT();
  const router = useRouter();
  const pathname = usePathname();
  const { data: session } = useSession();

  const [menuOpen, setMenuOpen] = useState(false);
  const [profileMenuToggle, setProfileMenuToggle] = useState(false);
  const collapsed = useSyncExternalStore(subscribeSide, sideCollapsed, () => false);
  const [peek, setPeek] = useState(false);
  const peekTimer = useRef(0);

  // Pages reached by client navigation never ran the layout's inline script: apply the saved choice here.
  useEffect(() => {
    let saved = null;
    try {
      saved = localStorage.getItem(SIDE_KEY);
    } catch {}
    if (saved === "collapsed" && !sideCollapsed()) setSideCollapsed(true);
    return () => clearTimeout(peekTimer.current);
  }, []);

  const openPeek = () => {
    if (!sideCollapsed()) return;
    clearTimeout(peekTimer.current);
    peekTimer.current = setTimeout(() => setPeek(true), 90);
  };
  const closePeek = () => {
    clearTimeout(peekTimer.current);
    peekTimer.current = setTimeout(() => setPeek(false), 200);
  };
  const toggleSide = () => {
    clearTimeout(peekTimer.current);
    setPeek(false);
    setSideCollapsed(!collapsed);
  };
  const peeking = collapsed && peek;
  const parts = (pathname || "").split("/");
  const shopId = pathname?.startsWith("/app/shop/") ? parts[3] : null;
  const section = parts.length === 4 ? "homepage" : parts[4];
  const activeShopMenu = shopId && SHOP_LINKS.some((link) => link.key === section) ? section : "";
  const activeMenu = shopId ? "shop"
    : pathname?.startsWith("/app/themes") ? "themes"
    : pathname?.startsWith("/app/wallet") ? "wallet"
    : pathname?.startsWith("/app/account") ? "account"
    : pathname?.startsWith("/app/network") ? "network"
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
    `relative flex w-full items-center gap-3 rounded-lg px-3 py-2 [@media(pointer:coarse)]:min-h-10 text-sm font-medium outline-none transition-colors duration-200 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-purple-500/60 ${
      active
        ? "bg-white/[0.06] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
        : "text-white/55 hover:bg-white/[0.03] hover:text-white"
    }`;

  // The session carries the subscription plan only, so a granted plan may still show the lock; the page itself
  // asks the server, which decides.
  const locked = (feature) => Boolean(feature) && Boolean(session) && !planAllows(session.user?.plan ?? session.user?.accountType, feature);

  const NavItem = ({ href, icon, label, active, lock = false }) => (
    <Link onClick={closeAll} href={href} aria-current={active ? "page" : undefined} className={linkClass(active)}>
      {active && <span className="absolute left-0 top-1/2 h-3.5 w-[3px] -translate-y-1/2 rounded-r-[1px] bg-purple-500 shadow-[0_0_8px_rgba(168,85,247,0.6)]" aria-hidden="true" />}
      <FontAwesomeIcon icon={icon} fixedWidth className={`shrink-0 text-[13px] ${active ? "text-purple-400" : "text-white/35"}`} />
      <span className="qs-side-label truncate">{t(label)}</span>
      {/* The PlanLock look without its link: a link inside this link would not be valid HTML. */}
      {lock && (
        <span className="qs-side-label ml-auto" title={t("Comes with {plan}", { plan: "Network" })}>
          <Badge tone="locked">
            <FontAwesomeIcon icon={faLock} className="h-2.5 w-2.5" aria-hidden="true" />
            Network
          </Badge>
        </span>
      )}
    </Link>
  );

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-[997] flex h-14 items-center justify-between border-b border-white/[0.06] bg-black/80 px-4 backdrop-blur-md md:hidden">
        <Link href="/app" className={`rounded-lg [@media(pointer:coarse)]:-m-1 [@media(pointer:coarse)]:p-1 ${focusRing}`}>
          <Image src="/logo.png" width={40} height={40} alt={t("quickshop dashboard")} className="h-8 w-auto" />
        </Link>
        <button
          onClick={() => setMenuOpen(true)}
          aria-label={t("Open menu")}
          aria-expanded={menuOpen}
          className={`flex h-9 w-9 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10 cursor-pointer items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04] text-sm text-white transition-colors duration-200 hover:border-white/20 active:scale-95 ${focusRing}`}
        >
          <FontAwesomeIcon icon={faBars} />
        </button>
      </div>

      <div
        onClick={closeAll}
        className={`fixed inset-0 z-[998] bg-black/70 backdrop-blur-sm duration-300 md:hidden ${
          menuOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />

      <aside
        aria-label={t("Dashboard")}
        data-peek={peeking ? "true" : undefined}
        onMouseEnter={openPeek}
        onMouseLeave={closePeek}
        onFocus={openPeek}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) closePeek();
        }}
        className={`qs-dash-side fixed top-0 left-0 z-[999] flex h-full w-64 flex-col overflow-x-hidden border-r border-white/[0.06] bg-[#09090b] px-4 pb-4 pt-5 duration-300 ease-out md:translate-x-0 ${
          menuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="relative mb-7 flex items-center justify-between gap-2">
          <Link onClick={closeAll} href="/" className={`shrink-0 rounded-lg ${focusRing}`}>
            <Image src="/logo.png" width={40} height={40} alt={t("quickshop home")} />
          </Link>
          <button
            type="button"
            onClick={toggleSide}
            aria-label={collapsed ? t("Keep the sidebar open") : t("Collapse the sidebar")}
            title={collapsed ? t("Keep the sidebar open") : t("Collapse the sidebar")}
            className={`qs-side-wide hidden h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-xs text-white/40 transition-colors duration-200 hover:bg-white/[0.05] hover:text-white md:flex ${focusRing}`}
          >
            <FontAwesomeIcon icon={collapsed ? faAnglesRight : faAnglesLeft} />
          </button>
          <button
            onClick={closeAll}
            aria-label={t("Close menu")}
            className={`flex h-9 w-9 [@media(pointer:coarse)]:h-10 [@media(pointer:coarse)]:w-10 cursor-pointer items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04] text-sm text-white transition-colors duration-200 hover:border-white/20 md:hidden ${focusRing}`}
          >
            <FontAwesomeIcon icon={faXmark} />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-6 overflow-y-auto overflow-x-hidden">
          {shopId && (
            <nav aria-label={t("Shop")} className="flex w-full flex-col gap-0.5">
              <p className={`qs-side-label whitespace-nowrap px-3 pb-2 ${labelClass}`}>{t("Shop")}</p>
              {SHOP_LINKS.map((link) => (
                <NavItem key={link.key} href={`/app/shop/${shopId}${link.suffix}`} icon={link.icon} label={link.label} active={activeShopMenu === link.key} />
              ))}
            </nav>
          )}

          <nav aria-label={t("Main")} className="flex w-full flex-col gap-0.5">
            <p className={`qs-side-label whitespace-nowrap px-3 pb-2 ${labelClass}`}>{t("Menu")}</p>
            {MAIN_LINKS.map((link) => (
              <NavItem key={link.key} href={link.href} icon={link.icon} label={link.label} active={activeMenu === link.key} lock={locked(link.feature)} />
            ))}
          </nav>
        </div>

        <div className="mt-4 w-full border-t border-white/5 pt-4">
          <div className={`qs-side-wide mb-3 flex items-center justify-between gap-3 pl-3 ${collapsed && !peeking ? "md:hidden" : ""}`}>
            <span className={`truncate whitespace-nowrap ${labelClass}`} aria-hidden="true">
              {t("Language")}
            </span>
            <LanguageToggle value={t.lang} label={t("Dashboard language")} className="shrink-0 [@media(pointer:coarse)]:[&>button]:h-10" />
          </div>
          <button
            onClick={handleLoginBtn}
            aria-expanded={session ? profileMenuToggle : undefined}
            className={`flex w-full cursor-pointer items-center gap-3 rounded-lg border border-white/[0.08] qs-surface px-3 py-2.5 text-sm font-semibold text-white transition-colors duration-200 hover:border-white/20 ${focusRing}`}
          >
            {session ? (
              <>
                {session.user?.image ? (
                  <Image className="shrink-0 rounded-full" src={session.user.image} width={24} height={24} alt="" />
                ) : (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[11px] font-bold text-white/70" aria-hidden="true">
                    {(session.user?.name || "?").trim().charAt(0).toUpperCase()}
                  </span>
                )}
                <span className="qs-side-label min-w-0 flex-1 truncate text-left">{session.user?.name}</span>
                <FontAwesomeIcon
                  icon={faChevronDown}
                  className={`qs-side-label shrink-0 text-xs text-white/40 transition-transform duration-300 motion-reduce:transition-none ${profileMenuToggle ? "rotate-180" : "rotate-0"}`}
                />
              </>
            ) : (
              <>
                <FontAwesomeIcon icon={faDiscord} className="shrink-0" /> <span className="qs-side-label">{t("Login")}</span>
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
                className={`mt-2 w-full cursor-pointer rounded-lg border border-white/[0.08] px-4 py-2.5 text-sm font-bold text-white/70 transition-colors duration-200 hover:border-red-500/40 hover:text-red-400 ${focusRing}`}
              >
                {t("Log out")}
              </button>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
