import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

import Header from "@/components/Header";
import Loader from "@/components/Loader";
import SessionWrapper from "@/components/SessionWrapper";
import Head from "next/head";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "quickshop",
  description: "Create your own shop, for your server for FREE!",
};

export default function RootLayout({ children }) {
  return (
    <SessionWrapper>
      <html lang="en">
        <Head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="true" />
          <link href="https://fonts.googleapis.com/css2?family=Imperial+Script&family=Modak&family=Pacifico&family=Permanent+Marker&display=swap" rel="stylesheet" />
        </Head>
        <body className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
          <Loader />
          <div className="w-full h-screen bg-black text-white">
            <Header />
            <div className="w-full h-screen ease-in-out">
              {children}
            </div>
          </div>
        </body>
      </html>
    </SessionWrapper>
  );
}
