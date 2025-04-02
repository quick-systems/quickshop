"use client";
import { useEffect, useState } from "react";

import Image from "next/image";
import Link from "next/link";
import { faDiscord } from "@fortawesome/free-brands-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";

export default function FooterWrapper({ children }) {
    return (
        <div className="footer w-full bg-[#111]/50 p-5 flex justify-between items-center">
            <Image src="/logo.png" width={64} height={64} alt="quickshop logo"/>  
            
            <div className="flex flex-row space-x-10"> 
                <div className="flex flex-col items-end space-y-2">
                    <Link href="/" className="text-purple-500 hover:text-purple hover:scale-105 duration-300 p-2 font-black text-xl">
                        Homepage
                    </Link>
                    <Link href="/#pricing" className="text-purple-500 hover:text-purple hover:scale-105 duration-300 p-2 font-black text-xl">
                        Pricing
                    </Link>
                    <Link href="/docs" className="text-purple-500 hover:text-purple hover:scale-105 duration-300 p-2 font-black text-xl">
                        Documentation
                    </Link>
                    <Link href="/app" className="text-purple-500 hover:text-purple hover:scale-105 duration-300 p-2 font-black text-xl">
                        Dashboard
                    </Link>
                </div>
            </div>
        </div>
    );
};
