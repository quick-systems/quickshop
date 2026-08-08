import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./scroll-animations.css";

import Header from "@/components/Header";
import Loader from "@/components/Loader";
import CookieConsent from "@/components/CookieConsent";
import { PopupProvider } from "@/components/PopUpContext";
import { ToastProvider } from "@/components/ToastContext";
import SessionWrapper from "@/components/SessionWrapper";
// The /next entrypoint over /react: it hooks Next's router, so client-side
// navigations register as page views instead of only the first load.
import { Analytics } from "@vercel/analytics/next";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL = (process.env.NEXTAUTH_URL || "https://quickshop.kotelek.dev").replace(/\/$/, "");

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "quickshop - free item shop for your Minecraft server",
    template: "%s - quickshop",
  },
  description:
    "Create a free item shop for your Minecraft server in minutes. Sell ranks, keys and items in any currency, get paid straight to your own Stripe account, and have purchases delivered automatically.",
  keywords: [
    "quickshop",
    "game server shop",
    "item shop",
    "sell in-game items",
    "Minecraft store",
    "Minecraft item shop",
    "sell Minecraft ranks",
    "Tebex alternative",
    "game server webstore",
    "Stripe game payments",
  ],
  applicationName: "quickshop",
  authors: [{ name: "xKotelek", url: "https://kotelek.dev" }],
  creator: "xKotelek",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "quickshop",
    url: SITE_URL,
    title: "quickshop - free item shop for your Minecraft server",
    description:
      "Sell ranks, keys and items on your Minecraft server in any currency. Free to open, paid straight to your own Stripe account, delivered automatically.",
    images: [{ url: "/logo.png", width: 512, height: 512, alt: "quickshop" }],
  },
  twitter: {
    card: "summary",
    title: "quickshop - free item shop for your Minecraft server",
    description:
      "Sell ranks, keys and items on your Minecraft server. Free to open, delivered automatically.",
    images: ["/logo.png"],
  },
  icons: { icon: "/logo.png", apple: "/logo.png" },
  robots: { index: true, follow: true },
};

export const viewport = {
  width: "device-width",
  initialScale: 1.0,
  themeColor: "#000000",
};

export default function RootLayout({ children }) {
  return (
    <SessionWrapper>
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
          <ToastProvider>
            <PopupProvider>
              <Loader />
              <Analytics />
              <Header />
              {children}
              <CookieConsent />
            </PopupProvider>
          </ToastProvider>
        </body>
      </html>
    </SessionWrapper>
  );
}
