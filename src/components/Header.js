"use client";
import { useEffect, useRef, useState } from "react";
import { signIn, signOut, useSession } from 'next-auth/react';
import Link from "next/link";
import Image from "next/image";

import { config } from '@fortawesome/fontawesome-svg-core';
import '@fortawesome/fontawesome-svg-core/styles.css';
config.autoAddCss = false;

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBars, faXmark, faChevronDown } from "@fortawesome/free-solid-svg-icons";
import { faDiscord } from "@fortawesome/free-brands-svg-icons";

import ConditionalHeader from "./ConditionalHeader";

const NAV_LINKS = [
  { href: "/", label: "Homepage" },
  { href: "/#pricing", label: "Pricing" },
  { href: "/docs", label: "Documentation" },
];

const ACCOUNT_LINKS = [
  { href: "/app/account", label: "Your account" },
  { href: "/app", label: "Dashboard" },
];

const menuItemClass =
  "flex w-full items-center justify-center rounded-lg px-4 py-2 text-sm font-semibold text-white/70 transition-colors duration-200 hover:bg-white/5 hover:text-white";

export default function HeaderWrapper() {
  const { data: session } = useSession();

  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 80);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY;

      if (menuOpen || accountOpen) {
        setHidden(false);
      } else if (y > lastScrollY.current && y > 80) {
        setHidden(true);
      } else if (y < lastScrollY.current) {
        setHidden(false);
      }

      lastScrollY.current = y;
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [menuOpen, accountOpen]);

  useEffect(() => {
    if (!accountOpen) return;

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

  const closeAll = () => {
    setMenuOpen(false);
    setAccountOpen(false);
  };

  return (
    <ConditionalHeader>
      <header
        className={`fixed top-0 left-0 z-[999] w-full border-b border-white/10 bg-black/60 backdrop-blur-[8px] duration-500 ${
          hidden ? "-translate-y-full" : "translate-y-0"
        } ${mounted ? "opacity-100" : "opacity-0"}`}
      >
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-3">
          <Link href="/" onClick={closeAll} className="shrink-0">
            <Image src="/logo.png" width={52} height={52} alt="quickshop logo" />
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                onClick={closeAll}
                className="rounded-lg px-4 py-2 text-sm font-semibold text-white/60 transition-colors duration-200 hover:bg-white/5 hover:text-white"
              >
                {link.label}
              </Link>
            ))}

            <div className="relative ml-3" data-account-menu>
              {session ? (
                <>
                  <button
                    onClick={() => setAccountOpen((open) => !open)}
                    className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-purple px-4 py-2 text-sm font-bold text-white duration-300 hover:bg-purple-500"
                  >
                    <Image className="rounded-full" src={session.user?.image} width={20} height={20} alt="" />
                    {session.user?.name}
                    <FontAwesomeIcon
                      icon={faChevronDown}
                      className={`text-xs duration-300 ${accountOpen ? "rotate-180" : "rotate-0"}`}
                    />
                  </button>

                  <div
                    className={`absolute left-0 right-0 top-[calc(100%+8px)] origin-top rounded-xl border border-white/10 bg-[#0d0d0f] p-1 transition-[opacity,transform] duration-200 ${
                      accountOpen
                        ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
                        : "pointer-events-none -translate-y-1 scale-95 opacity-0"
                    }`}
                  >
                    {ACCOUNT_LINKS.map((link) => (
                      <Link key={link.label} href={link.href} onClick={closeAll} className={menuItemClass}>
                        {link.label}
                      </Link>
                    ))}
                    <button
                      onClick={() => signOut({ callbackUrl: "/" })}
                      className={`${menuItemClass} cursor-pointer hover:text-purple-500`}
                    >
                      Log out
                    </button>
                  </div>
                </>
              ) : (
                <button
                  onClick={() => signIn("discord")}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-purple px-4 py-2 text-sm font-bold text-white duration-300 hover:bg-purple-500"
                >
                  <FontAwesomeIcon icon={faDiscord} /> Login
                </button>
              )}
            </div>
          </nav>

          <button
            onClick={() => { setAccountOpen(false); setMenuOpen((open) => !open); }}
            aria-label="Toggle menu"
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-white/10 bg-[#0d0d0f] text-lg text-white transition-[color,border-color,transform] duration-200 hover:border-purple-500/40 active:scale-95 md:hidden"
          >
            <FontAwesomeIcon
              icon={menuOpen ? faXmark : faBars}
              className={`duration-300 ${menuOpen ? "rotate-90" : "rotate-0"}`}
            />
          </button>
        </div>

        <div
          className={`grid overflow-hidden transition-[grid-template-rows,opacity] duration-300 ease-out md:hidden ${
            menuOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
          }`}
        >
          <div className="overflow-hidden">
            <div className="flex flex-col gap-1 px-5 pb-5">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  onClick={closeAll}
                  className="rounded-xl border border-white/10 bg-[#0d0d0f] px-4 py-3 text-center text-sm font-semibold text-white/70 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                >
                  {link.label}
                </Link>
              ))}

              {session ? (
                <>
                  {ACCOUNT_LINKS.map((link) => (
                    <Link
                      key={link.label}
                      href={link.href}
                      onClick={closeAll}
                      className="rounded-xl border border-white/10 bg-[#0d0d0f] px-4 py-3 text-center text-sm font-semibold text-white/70 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                    >
                      {link.label}
                    </Link>
                  ))}
                  <button
                    onClick={() => signOut({ callbackUrl: "/" })}
                    className="cursor-pointer rounded-xl bg-purple px-4 py-3 text-center text-sm font-bold text-white duration-300 hover:bg-purple-500"
                  >
                    <Image
                      className="mr-2 inline rounded-full align-text-bottom"
                      src={session.user?.image}
                      width={18}
                      height={18}
                      alt=""
                    />
                    Log out
                  </button>
                </>
              ) : (
                <button
                  onClick={() => { setMenuOpen(false); signIn("discord"); }}
                  className="cursor-pointer rounded-xl bg-purple px-4 py-3 text-center text-sm font-bold text-white duration-300 hover:bg-purple-500"
                >
                  <FontAwesomeIcon className="mr-2" icon={faDiscord} /> Login
                </button>
              )}
            </div>
          </div>
        </div>
      </header>
    </ConditionalHeader>
  );
}
