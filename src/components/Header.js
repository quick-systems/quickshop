"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { signIn, signOut, useSession } from "next-auth/react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import Image from "next/image";

import { config } from "@fortawesome/fontawesome-svg-core";
import "@fortawesome/fontawesome-svg-core/styles.css";
config.autoAddCss = false;

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faChevronDown, faGaugeHigh, faRightFromBracket, faUser } from "@fortawesome/free-solid-svg-icons";
import { faDiscord } from "@fortawesome/free-brands-svg-icons";

import ConditionalHeader from "./ConditionalHeader";
import { focusRing } from "@/components/dash/ui";
import LanguagePicker from "@/components/i18n/LanguagePicker";

// English labels; the homepage passes its own (in the page's language).
const DEFAULT_NAV = {
  themes: "Themes",
  checkout: "Checkout",
  plugin: "Plugin",
  pricing: "Pricing",
  docs: "Docs",
  login: "Log in",
  loginDiscord: "Log in with Discord",
  start: "Start for free",
  dashboard: "Dashboard",
  account: "Your account",
  logout: "Log out",
  menuOpen: "Open menu",
  menuClose: "Close menu",
  main: "Main",
  language: "Language",
};

// Homepage sections the nav links to; each id exists on the homepage.
const SECTIONS = ["themes", "checkout", "plugin", "pricing"];

function navLinks(copy) {
  return [
    ...SECTIONS.map((section) => ({ href: `/#${section}`, section, label: copy[section] })),
    { href: "/docs", key: "docs", label: copy.docs },
  ];
}

function accountLinks(copy) {
  return [
    { href: "/app", key: "dashboard", label: copy.dashboard, icon: faGaugeHigh },
    { href: "/app/account", key: "account", label: copy.account, icon: faUser },
  ];
}

const menuItem = `flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold text-white/70 transition-colors duration-200 hover:bg-white/[0.06] hover:text-white ${focusRing}`;

/** The homepage section in view, for the active nav link. */
function useActiveSection(enabled) {
  const [active, setActive] = useState(null);
  useEffect(() => {
    if (!enabled) return undefined;
    const ids = SECTIONS;
    const seen = new Map();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) seen.set(entry.target.id, entry.isIntersecting);
        setActive(ids.find((id) => seen.get(id)) ?? null);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    const nodes = ids.map((id) => document.getElementById(id)).filter(Boolean);
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [enabled]);
  return enabled ? active : null;
}

const OWN_HEADER = new Set(["/", "/auth"]);

/**
 * The site header. The root layout renders it everywhere but the homepage and the sign-in
 * page, which render their own (standalone) with their language.
 */
export default function HeaderWrapper({ nav: copy = DEFAULT_NAV, lang = null, standalone = false }) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const home = pathname === "/";
  const NAV_LINKS = navLinks(copy);
  const ACCOUNT_LINKS = accountLinks(copy);

  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hovered, setHovered] = useState(null);
  const [indicator, setIndicator] = useState(null);
  const lastScrollY = useRef(0);
  const nav = useRef(null);
  const links = useRef({});

  const active = useActiveSection(home);
  const target = hovered ?? (home ? active : pathname.startsWith("/docs") ? "docs" : null);

  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 12);
      if (menuOpen || accountOpen) setHidden(false);
      else if (y > lastScrollY.current && y > 160) setHidden(true);
      else if (y < lastScrollY.current - 4) setHidden(false);
      lastScrollY.current = y;
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [menuOpen, accountOpen]);

  const measure = useCallback(() => {
    const key = target;
    const node = key ? links.current[key] : null;
    const box = nav.current;
    if (!node || !box) {
      setIndicator((current) => (current ? { ...current, visible: false } : null));
      return;
    }
    const a = node.getBoundingClientRect();
    const b = box.getBoundingClientRect();
    setIndicator({ x: a.left - b.left, w: a.width, visible: true });
  }, [target]);

  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  useEffect(() => {
    if (!accountOpen) return undefined;
    const handlePointerDown = (event) => {
      if (!event.target.closest?.("[data-account-menu]")) setAccountOpen(false);
    };
    const handleKey = (event) => {
      if (event.key === "Escape") setAccountOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, [accountOpen]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleKey = (event) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [menuOpen]);

  const closeAll = () => {
    setMenuOpen(false);
    setAccountOpen(false);
  };

  const raised = scrolled || menuOpen;

  if (OWN_HEADER.has(pathname) && !standalone) return null;

  return (
    <ConditionalHeader>
      <header
        className={`fixed inset-x-0 top-0 z-[999] px-3 pt-3 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] sm:px-4 ${hidden ? "-translate-y-[120%]" : "translate-y-0"}`}
      >
        <div
          className={`mx-auto w-full max-w-6xl rounded-2xl border transition-[background-color,border-color,box-shadow,backdrop-filter] duration-500 ${
            raised
              ? "border-white/10 bg-[#0a0a0d]/75 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.05)] backdrop-blur-xl backdrop-saturate-150"
              : "border-transparent bg-transparent"
          }`}
        >
          <div className="flex items-center justify-between gap-4 py-2 pl-3 pr-2">
            <Link href="/" onClick={closeAll} className={`group flex shrink-0 items-center gap-2.5 rounded-xl pr-2 [@media(pointer:coarse)]:-my-1 [@media(pointer:coarse)]:py-1 ${focusRing}`}>
              <Image src="/logo.png" width={34} height={34} alt="" priority className="transition-transform duration-500 group-hover:rotate-[-8deg]" />
              <span className="text-[17px] font-semibold tracking-[-0.02em] text-white">quickshop</span>
            </Link>

            <nav ref={nav} aria-label={copy.main} className="relative hidden items-center lg:flex" onMouseLeave={() => setHovered(null)}>
              <span
                aria-hidden="true"
                className="qs-indicator rounded-lg bg-white/[0.07]"
                style={{ "--x": `${indicator?.x ?? 0}px`, "--w": `${indicator?.w ?? 0}px`, opacity: indicator?.visible ? 1 : 0 }}
              />
              {NAV_LINKS.map((link) => {
                const key = link.section ?? link.key;
                const current = link.section ? home && active === link.section : pathname.startsWith(link.href);
                return (
                  <Link
                    key={key}
                    ref={(node) => {
                      links.current[key] = node;
                    }}
                    href={link.href}
                    onClick={closeAll}
                    onMouseEnter={() => setHovered(key)}
                    onFocus={() => setHovered(key)}
                    onBlur={() => setHovered(null)}
                    aria-current={current ? (link.section ? "location" : "page") : undefined}
                    className={`relative rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200 xl:px-4 ${current || hovered === key ? "text-white" : "text-white/55"} ${focusRing}`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>

            <div className="hidden items-center gap-2 lg:flex">
              {lang && <LanguagePicker value={lang} label={copy.language} align="right" />}
              {session ? (
                <div className="relative" data-account-menu>
                  <button
                    type="button"
                    onClick={() => setAccountOpen((open) => !open)}
                    aria-expanded={accountOpen}
                    aria-haspopup="menu"
                    className={`qs-cta qs-cta-ghost inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl pl-1.5 pr-3 text-sm font-semibold ${focusRing}`}
                  >
                    {session.user?.image ? (
                      <Image className="rounded-lg" src={session.user.image} width={28} height={28} alt="" />
                    ) : (
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-purple-500/20 text-xs text-purple-200" aria-hidden="true">
                        <FontAwesomeIcon icon={faUser} />
                      </span>
                    )}
                    <span className="max-w-[9rem] truncate">{session.user?.name}</span>
                    <FontAwesomeIcon
                      icon={faChevronDown}
                      className={`text-[10px] text-white/50 transition-transform duration-300 motion-reduce:transition-none ${accountOpen ? "rotate-180" : "rotate-0"}`}
                      aria-hidden="true"
                    />
                  </button>

                  <div
                    role="menu"
                    inert={!accountOpen}
                    className={`qs-glass absolute right-0 top-[calc(100%+10px)] w-56 origin-top-right rounded-xl p-1.5 transition-[opacity,transform,filter] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      accountOpen ? "pointer-events-auto translate-y-0 scale-100 opacity-100 blur-0" : "pointer-events-none -translate-y-1 scale-[0.97] opacity-0 blur-[2px]"
                    }`}
                  >
                    {ACCOUNT_LINKS.map((link) => (
                      <Link key={link.key} role="menuitem" href={link.href} onClick={closeAll} className={menuItem}>
                        <FontAwesomeIcon icon={link.icon} className="w-3.5 text-xs text-white/40" aria-hidden="true" />
                        {link.label}
                      </Link>
                    ))}
                    <div className="my-1 h-px bg-white/[0.06]" />
                    <button type="button" role="menuitem" onClick={() => signOut({ callbackUrl: "/" })} className={`${menuItem} hover:text-red-300`}>
                      <FontAwesomeIcon icon={faRightFromBracket} className="w-3.5 text-xs text-white/40" aria-hidden="true" />
                      {copy.logout}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => signIn("discord")}
                    disabled={status === "loading"}
                    className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl px-3.5 text-sm font-semibold text-white/70 transition-colors hover:bg-white/[0.05] hover:text-white disabled:opacity-50 ${focusRing}`}
                  >
                    <FontAwesomeIcon icon={faDiscord} aria-hidden="true" /> {copy.login}
                  </button>
                  <Link href="/app/new" className={`qs-cta qs-cta-primary inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold ${focusRing}`}>
                    {copy.start}
                  </Link>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                setAccountOpen(false);
                setMenuOpen((open) => !open);
              }}
              aria-label={menuOpen ? copy.menuClose : copy.menuOpen}
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              className={`qs-press relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] lg:hidden ${focusRing}`}
            >
              <span aria-hidden="true" className="relative block h-3 w-4">
                <span className={`absolute left-0 h-[1.5px] w-4 rounded-full bg-white transition-all duration-300 ${menuOpen ? "top-1/2 -translate-y-1/2 rotate-45" : "top-0"}`} />
                <span className={`absolute left-0 h-[1.5px] w-4 rounded-full bg-white transition-all duration-300 ${menuOpen ? "top-1/2 -translate-y-1/2 -rotate-45" : "top-full -translate-y-full"}`} />
              </span>
            </button>
          </div>

          <div
            id="mobile-menu"
            inert={!menuOpen}
            className={`grid overflow-hidden transition-[grid-template-rows,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] lg:hidden ${
              menuOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
            }`}
          >
            <div className="overflow-hidden">
              <nav aria-label={copy.mobileNav ?? "Mobile"} className="flex flex-col px-2 pb-3 pt-1">
                {[...NAV_LINKS, ...(session ? ACCOUNT_LINKS : [])].map((link, index) => (
                  <Link
                    key={link.section ?? link.key}
                    href={link.href}
                    onClick={closeAll}
                    style={{ transitionDelay: menuOpen ? `${80 + index * 40}ms` : "0ms" }}
                    className={`flex items-center justify-between rounded-xl px-3 py-3.5 text-base font-semibold text-white/80 transition-[opacity,transform,background-color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-white/[0.05] ${
                      menuOpen ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
                    } ${focusRing}`}
                  >
                    {link.label}
                    <FontAwesomeIcon icon={faArrowRight} className="text-xs text-white/30" aria-hidden="true" />
                  </Link>
                ))}
                {lang && (
                  <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <span aria-hidden="true" className="min-w-0 truncate text-sm font-semibold text-white/50">{copy.language}</span>
                    <LanguagePicker value={lang} label={copy.language} align="right" />
                  </div>
                )}
                <div className="mt-2 grid grid-cols-1 gap-2 border-t border-white/[0.06] px-1 pt-3">
                  {session ? (
                    <button
                      type="button"
                      onClick={() => signOut({ callbackUrl: "/" })}
                      className={`qs-cta qs-cta-ghost inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-semibold ${focusRing}`}
                    >
                      <FontAwesomeIcon icon={faRightFromBracket} aria-hidden="true" /> {copy.logout}
                    </button>
                  ) : (
                    <>
                      <Link href="/app/new" onClick={closeAll} className={`qs-cta qs-cta-primary inline-flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold ${focusRing}`}>
                        {copy.start}
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          signIn("discord");
                        }}
                        className={`qs-cta qs-cta-ghost inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-semibold ${focusRing}`}
                      >
                        <FontAwesomeIcon icon={faDiscord} aria-hidden="true" /> {copy.loginDiscord}
                      </button>
                    </>
                  )}
                </div>
              </nav>
            </div>
          </div>
        </div>
      </header>
    </ConditionalHeader>
  );
}
