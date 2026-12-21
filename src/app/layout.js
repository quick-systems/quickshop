import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./motion.css";

import Header from "@/components/Header";
import MotionRuntime from "@/components/motion/MotionRuntime";
import CookieConsent from "@/components/CookieConsent";
import DocumentLang from "@/components/DocumentLang";
import { PopupProvider } from "@/components/PopUpContext";
import { ToastProvider } from "@/components/ToastContext";
import SessionWrapper from "@/components/SessionWrapper";
import AnalyticsGate from "@/components/legal/AnalyticsGate";
import LegalAcceptanceDialog from "@/components/legal/LegalAcceptanceDialog";
import { DOCUMENTS } from "@/content/legal-v2";
import { requestDocumentLang } from "@/lib/document-lang-server";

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
    default: "quickshop - the Minecraft webstore that pays you directly",
    template: "%s - quickshop",
  },
  description:
    "Open a free webstore for your Minecraft server. Get paid straight to your own Stripe account with fees from 0%, sell in 19 languages and 13 currencies, and have purchases delivered automatically.",
  keywords: [
    "quickshop",
    "game server shop",
    "item shop",
    "sell in-game items",
    "Minecraft store",
    "Minecraft item shop",
    "sell Minecraft ranks",
    "Minecraft webstore",
    "Minecraft server store",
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
    title: "quickshop - the Minecraft webstore that pays you directly",
    description:
      "Sell ranks, keys and items on your Minecraft server in 19 languages and 13 currencies. Free to open, paid straight to your own Stripe account, delivered automatically.",
    images: [{ url: "/logo.png", width: 512, height: 512, alt: "quickshop" }],
  },
  twitter: {
    card: "summary",
    title: "quickshop - the Minecraft webstore that pays you directly",
    description:
      "Sell ranks, keys and items on your Minecraft server. Free to open, paid to your own Stripe account, delivered automatically.",
    images: ["/logo.png"],
  },
  icons: { icon: "/logo.png", apple: "/logo.png" },
  robots: { index: true, follow: true },
};

export const viewport = {
  width: "device-width",
  initialScale: 1.0,
  themeColor: "#050507",
};

export default async function RootLayout({ children }) {
  const cookieVersion = DOCUMENTS.cookies.version;
  // The page's own language (document-lang.js); prerendered theme previews get English.
  const lang = await requestDocumentLang();
  return (
    <SessionWrapper>
      {/* The dashboard sets data-dash-side on <html> before hydration (saved sidebar width). */}
      {/* data-scroll-behavior: in-page links scroll smoothly, a new page still starts at its top at once. */}
      <html lang={lang} className={`${geistSans.variable} ${geistMono.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
        <body className="antialiased bg-[#050507] text-white">
          <ToastProvider>
            <PopupProvider>
              <DocumentLang />
              <MotionRuntime />
              <AnalyticsGate version={cookieVersion} />
              <Header />
              {children}
              <CookieConsent version={cookieVersion} />
              <LegalAcceptanceDialog />
            </PopupProvider>
          </ToastProvider>
        </body>
      </html>
    </SessionWrapper>
  );
}
