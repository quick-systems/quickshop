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
import { faHome, faBars, faXmark, faShop, faUser, faPenRuler } from "@fortawesome/free-solid-svg-icons";
import { faDiscord } from "@fortawesome/free-brands-svg-icons";

export default function HeaderWrapper({ children }) {
  const router = useRouter();
  const { data: session } = useSession();

  const [menuOpen, setMenuOpen] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [profileMenuToggle, setProfileMenuToggle] = useState(false);

  const handleLoginBtn = () => {
    if (!session) {
      setMenuOpen(false);
      signIn("discord").then(() => {
        if (typeof window !== 'undefined') {
          router.replace('/app');
        }
      });
    } else {
      setProfileMenuToggle(!profileMenuToggle);
    }
  };

  useEffect(() => {
    setTimeout(() => {
      setShowMenu(true);
    }, 300);
  }, []);

  return (
    <div className={`fixed top-0 left-0 h-full ${showMenu ? "blur-none translate-x-0" : "blur-[8px] -translate-x-64"} ${menuOpen ? "w-36 bg-transparent" : "w-64 bg-[#050505]"} md:bg-[#050505] md:w-64 duration-300 backdrop-blur-[8px] p-3 flex flex-col items-start z-[999] shadow-lg`}>
      <div className="flex items-center justify-between w-full mb-8">
        <Link href="/">
          <Image src="/logo.png" width={64} height={64} alt="quickshop logo" />
        </Link>
        <button 
          className="duration-800 px-4 py-2 bg-purple hover:scale-110 active:scale-90 cursor-pointer rounded-xl text-xl font-black md:hidden"
          onClick={() => { setProfileMenuToggle(false); setMenuOpen(!menuOpen); }}
        >
          <FontAwesomeIcon icon={menuOpen ? faXmark : faBars} className={`duration-300 ${menuOpen ? "rotate-360" : "rotate-0"}`} />
        </button>
      </div>
      <nav className={`${menuOpen ? "opacity-0 blur-[8px]" : "opacity-100 blur-none"} md:opacity-100 md:blur-none duration-300 flex flex-col w-full gap-2`}>
        <Link href="/" className="font-bold w-full bg-[#111] hover:bg-[#222] duration-300 px-4 py-2 rounded-lg flex items-center gap-3 pl-3">
          <FontAwesomeIcon icon={faHome} fixedWidth /> <span>Home</span>
        </Link>
        <Link href="/app" className="font-bold w-full bg-[#111] hover:bg-[#222] duration-300 px-4 py-2 rounded-lg flex items-center gap-3 pl-3">
          <FontAwesomeIcon icon={faShop} fixedWidth /> <span>Your Shops</span>
        </Link>
        <Link href="/app/themes" className="font-bold w-full bg-[#111] hover:bg-[#222] duration-300 px-4 py-2 rounded-lg flex items-center gap-3 pl-3">
          <FontAwesomeIcon icon={faPenRuler} fixedWidth /> <span>Your Themes</span>
        </Link>
        <Link href="/app/account" className="font-bold w-full bg-[#111] hover:bg-[#222] duration-300 px-4 py-2 rounded-lg flex items-center gap-3 pl-3">
          <FontAwesomeIcon icon={faUser} fixedWidth /> <span>Your Account</span>
        </Link>
      </nav>
      <div className={`${menuOpen ? "opacity-0 blur-[8px]" : "opacity-100 blur-none"} md:opacity-100 md:blur-none ${profileMenuToggle ? "" : "translate-y-28"} duration-300 mt-auto w-full`}>
        <button 
          onClick={handleLoginBtn} 
          className={`${profileMenuToggle ? "bottom-0" : "bottom-4"} relative cursor-pointer duration-300 mt-4 bg-purple hover:bg-purple-500 font-bold w-full py-2 rounded-lg flex items-center justify-center gap-2`}
        >
          {session ? (
            <>
              <Image className="rounded-full" src={session.user?.image} width={18} height={18} alt="User Profile Image" />
              {session.user?.name}
            </>
          ) : (
            <>
              <FontAwesomeIcon icon={faDiscord} /> Login
            </>
          )}
        </button>
        <div className={`${profileMenuToggle ? "blur-none" : "blur-[8px]"} duration-300 relative mt-2 flex flex-col w-full gap-2`}>
          <button 
            onClick={() => router.replace('/app')} 
            className="cursor-pointer bg-purple hover:bg-purple-500 font-bold w-full py-2 rounded-lg duration-300"
          >
            Dashboard
          </button>
          <button 
            onClick={() => { router.replace('/'); signOut(); }}
            className="cursor-pointer bg-purple hover:bg-purple-500 font-bold w-full py-2 rounded-lg duration-300"
          >
            Log out
          </button>
        </div>
      </div>
    </div>
  );
}