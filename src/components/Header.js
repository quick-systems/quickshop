"use client";
import { useEffect, useState } from "react";
import { signIn, signOut, useSession } from 'next-auth/react';
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";

import { config } from '@fortawesome/fontawesome-svg-core';
import '@fortawesome/fontawesome-svg-core/styles.css';
config.autoAddCss = false;

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBars, faXmark } from "@fortawesome/free-solid-svg-icons";
import { faDiscord } from "@fortawesome/free-brands-svg-icons";

import ConditionalHeader from "./ConditionalHeader";

export default function HeaderWrapper({ children }) {
  const router = useRouter();
  const { data: session } = useSession();
  
  const [logoLoaded, setLogoLoaded] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  
  // scrolling navbar hide
  const [scrolling, setScrolling] = useState(false);
  const [lastScrollY, setLastScrollY] = useState(0);
  // scrolling navbar hide

  const [homepageBtnLoaded, setHomepageBtnLoaded] = useState(false);
  const [pricingBtnLoaded, setPricingBtnLoaded] = useState(false);
  const [docsBtnLoaded, setDocsBtnLoaded] = useState(false);
  const [loginBtnLoaded, setLoginBtnLoaded] = useState(false);

  const animationStart = 200;
  const animationDelay = 100;

  useEffect(() => {
    setTimeout(() => setLoginBtnLoaded(true), animationStart);
    setTimeout(() => setDocsBtnLoaded(true), animationStart + animationDelay);
    setTimeout(() => setPricingBtnLoaded(true), animationStart + (2 * animationDelay));
    setTimeout(() => setHomepageBtnLoaded(true), animationStart + (3 * animationDelay));
    
    setTimeout(() => setLogoLoaded(true), animationStart + (5 * animationDelay));
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > lastScrollY && window.scrollY > 50) {
        if(menuOpen) {
          setScrolling(false);
          return;
        }

        setScrolling(true);
      } else if (window.scrollY < lastScrollY) {
        setScrolling(false);
      }
      setLastScrollY(window.scrollY);
    };
  
    window.addEventListener("scroll", handleScroll);
  
    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, [lastScrollY, menuOpen]);  

  const [profileMenuToggle, setProfileMenuToggle] = useState(false);

  const handleLoginBtn = () => {
    if (!session) {
      setMenuOpen(false);
      signIn("discord");
    } else {
      setProfileMenuToggle(!profileMenuToggle);
    }
  };
  
  return (
    <ConditionalHeader>
      <div className={`fixed w-full duration-300 ${scrolling ? "-translate-y-108 md:-translate-y-28" : "translate-y-0"} ${(menuOpen && profileMenuToggle) ? "!overflow-y-scroll" : "overflow-y-hidden "} ${menuOpen ? "h-[312px]" : "h-[105px]"} md:!h-auto p-5 flex flex-col md:flex-row justify-between items-center z-[999] rounded-b-2xl md:rounded-none backdrop-blur-[8px] md:!overflow-y-visible`}>
        <div className="flex justify-between w-full md:w-auto items-center">
          <Link href="/" onClick={() => setMenuOpen(false)} className={`duration-800 ${logoLoaded ? "translate-y-0 blur-none" : "-translate-y-24 blur-[8px]"}`}>
            <Image src="/logo.png" width={64} height={64} alt="quickshop logo" />
          </Link>
          <button 
            className={`${logoLoaded ? "translate-y-0" : "-translate-y-24"} duration-800 md:hidden px-4 py-2 bg-purple hover:scale-110 active:scale-90 cursor-pointer rounded-xl text-xl font-black`}
            onClick={() => { setProfileMenuToggle(false); setMenuOpen(!menuOpen); }}
          >
            <FontAwesomeIcon icon={menuOpen ? faXmark : faBars} className={`duration-300 ${menuOpen ? "rotate-360" : "rotate-0"}`} />
          </button>
        </div>

        <div className={`flex flex-col md:flex-row h-auto gap-4 items-center md:items-start flex-nowrap md:flex-wrap w-full md:w-auto md:translate-y-0 duration-300 ${menuOpen ? "translate-y-0" : "-translate-y-92"}`}>
          <div className={`duration-800 w-full md:w-auto ${homepageBtnLoaded ? "translate-y-0 blur-none" : "-translate-y-24 blur-[8px]"}`}>
            <Link 
              href="/" 
              onClick={() => { setProfileMenuToggle(false); setMenuOpen(false); }}
              className="flex duration-300 bg-white md:hover:bg-white text-black hover:text-white md:hover:text-black items-center justify-center px-4 py-2 rounded-xl font-bold hover:bg-purple-500 md:hover:scale-110 w-full md:w-auto"
            >
              Homepage
            </Link>
          </div>
          <div className={`duration-800 w-full md:w-auto ${pricingBtnLoaded ? "translate-y-0 blur-none" : "-translate-y-24 blur-[8px]"}`}>
            <Link 
              href="/#pricing" 
              onClick={() => { setProfileMenuToggle(false); setMenuOpen(false); }}
              className="flex duration-300 bg-white md:hover:bg-white text-black hover:text-white md:hover:text-black items-center justify-center px-4 py-2 rounded-xl font-bold hover:bg-purple-500 md:hover:scale-110 w-full md:w-auto"
            >
              Pricing
            </Link>
          </div>
          <div className={`duration-800 w-full md:w-auto ${docsBtnLoaded ? "translate-y-0 blur-none" : "-translate-y-24 blur-[8px]"}`}>
            <Link 
              href="/docs" 
              onClick={() => { setProfileMenuToggle(false); setMenuOpen(false); }}
              className="flex duration-300 bg-white md:hover:bg-white text-black hover:text-white md:hover:text-black items-center justify-center px-4 py-2 rounded-xl font-bold hover:bg-purple-500 md:hover:scale-110 w-full md:w-auto"
            >
              Documentation
            </Link>
          </div>
          <div className={`duration-800 w-full md:w-auto ${loginBtnLoaded ? "translate-y-0 blur-none" : "-translate-y-24 blur-[8px]"}`}>
            <button 
              onClick={() => { handleLoginBtn(); }}
              className="flex duration-300 cursor-pointer bg-purple md:hover:bg-purple text-white items-center justify-center px-4 py-2 rounded-xl font-bold hover:bg-purple-500 md:hover:scale-110 w-full md:w-auto"
            >
              {session ? (
                <>
                  <Image className="rounded-full mr-2" src={session.user?.image} width={18} height={18} alt="User Profile Image"/>
                  {session.user?.name}
                </>
              ) : (
                <>
                  <FontAwesomeIcon className="mr-2" icon={faDiscord} /> Login
                </>
              )}
            </button>
            <div className={`${profileMenuToggle ? "opacity-100 scale-100 translate-y-0" : "opacity-0 scale-50 -translate-y-24"} duration-300 fixed gap-y-2 z-[9999] top-[calc(100%+8px)] left-0 w-full flex flex-col items-center justify-center`}>
              <Link href="/app"
                className="flex duration-300 cursor-pointer bg-purple md:hover:bg-purple text-white items-center justify-center px-4 py-2 rounded-xl font-bold hover:bg-purple-500 md:hover:scale-110 w-full"
              >
                Dashboard
              </Link>
              <button
                onClick={() => { router.replace('/'); signOut();  }}
                className={`${(menuOpen && profileMenuToggle) ? "mb-5" : ""} flex cursor-pointer duration-300 bg-purple md:hover:bg-purple text-white items-center justify-center px-4 py-2 rounded-xl font-bold hover:bg-purple-500 md:hover:scale-110 w-full`}
              >
                Log out
              </button>
            </div>
          </div>
        </div>
      </div>
    </ConditionalHeader>
  );
}
