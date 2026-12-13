import "@/app/globals.css";
import "@/app/scroll-animations.css";

import Link from "next/link";

import HeaderDash from "@/components/HeaderDash";
import { focusRing } from "@/components/dash/ui";
import LegalReacceptBanner from "@/components/legal/LegalReacceptBanner";
import { requireUser } from "@/lib/api";
import { reacceptanceNeeded } from "@/lib/legal";

export default async function DashboardLayout({ children }) {
  const { user } = await requireUser();
  const legal = user ? await reacceptanceNeeded(user.id) : [];
  return (
    <div className="qs-ui flex h-screen w-full flex-col">
      <div className="flex min-h-0 flex-1">
        <HeaderDash />
        <div className="h-full flex-1 overflow-auto ease-in-out">
          {legal.length > 0 && (
            <div className="px-4 pt-4 sm:px-6">
              <LegalReacceptBanner documents={legal} />
            </div>
          )}
          {children}
        </div>
      </div>

      <div className="border-t border-white/10 bg-black py-3 md:pl-64">
        <p className="text-center text-sm font-medium text-white/40">
          Copyright &copy; 2024-{new Date().getFullYear()}{" "}
          <Link
            href="https://kotelek.dev"
            target="_blank"
            className={`rounded font-bold text-purple-400 transition-colors duration-200 hover:text-white ${focusRing}`}
          >
            xKotelek
          </Link>
        </p>
      </div>
    </div>
  );
}
