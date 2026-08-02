import "@/app/globals.css";
import "@/app/scroll-animations.css";

import Link from "next/link";

import HeaderDash from "@/components/HeaderDash";

export default function DashboardLayout({ children }) {
  return (
    <div className="flex h-screen w-full flex-col">
      <div className="flex min-h-0 flex-1">
        <HeaderDash />
        <div className="h-full flex-1 overflow-auto ease-in-out">
          {children}
        </div>
      </div>

      <div className="border-t border-white/10 bg-black py-3 md:pl-64">
        <p className="text-center text-sm font-medium text-white/40">
          Copyright &copy; 2024-{new Date().getFullYear()}{" "}
          <Link
            href="https://kotelek.dev"
            target="_blank"
            className="font-bold text-purple-500 transition-colors duration-200 hover:text-white"
          >
            xKotelek
          </Link>
        </p>
      </div>
    </div>
  );
}
