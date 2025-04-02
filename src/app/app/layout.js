import { Geist, Geist_Mono } from "next/font/google";
import "@/app/globals.css"; 
import "@/app/scroll-animations.css";

import HeaderDash from "@/components/HeaderDash"; 
import Loader from "@/components/Loader";
import { PopupProvider } from "@/components/PopUpContext";
import SessionWrapper from "@/components/SessionWrapper";
import { Analytics } from "@vercel/analytics/react";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export default function DashboardLayout({ children }) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="true" />
        <link 
          href="https://fonts.googleapis.com/css2?family=Imperial+Script&family=Modak&family=Pacifico&family=Permanent+Marker&display=swap" 
          rel="stylesheet" 
        />
      </head>
      <body className="antialiased bg-black text-white">
        <SessionWrapper>
          <Loader />
          <Analytics />
          <div className="w-full h-screen">
            <HeaderDash /> 
            <div className="w-full h-screen ease-in-out">{children}</div>
          </div>
        </SessionWrapper>
      </body>
    </html>
  );
}
