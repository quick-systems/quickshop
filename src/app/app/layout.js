import "@/app/globals.css";

import Link from "next/link";

import HeaderDash from "@/components/HeaderDash";
import { focusRing } from "@/components/dash/ui";
import { I18nProvider } from "@/components/i18n/I18nProvider";
import LegalReacceptBanner from "@/components/legal/LegalReacceptBanner";
import { requireUser } from "@/lib/api";
import { getPanelLang, getT } from "@/lib/i18n-server";
import { reacceptanceNeeded } from "@/lib/legal";
import { htmlLang, legalLanguage } from "@/lib/locales";

// The dashboard is private: never indexed, whatever a page under it says (robots.txt disallows /app too, but a
// disallowed address can still be listed from links, so the pages say noindex themselves).
export async function generateMetadata() {
  const t = await getT();
  return { title: { absolute: t("quickshop dashboard") }, robots: { index: false, follow: false } };
}

export default async function DashboardLayout({ children }) {
  const { user } = await requireUser();
  const lang = await getPanelLang();
  // The documents exist in Polish and English and open in Polish by default, so every link names its language.
  const legal = (user ? await reacceptanceNeeded(user.id) : []).map((doc) => ({ ...doc, url: doc.url && `${doc.url}?lang=${legalLanguage(lang)}` }));
  return (
    <I18nProvider lang={lang}>
      <div lang={htmlLang(lang)} className="qs-ui flex h-dvh w-full flex-col">
        {/* Applies the saved sidebar width before the first paint, so the page never jumps. */}
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('qs-dash-side')==='collapsed')document.documentElement.dataset.dashSide='collapsed'}catch(e){}" }} />
        <div className="flex min-h-0 flex-1">
          <HeaderDash />
          {/* relative: absolutely positioned children (sr-only labels too) stay inside this scroller instead of lengthening the page. */}
          <div className="relative h-full flex-1 overflow-auto ease-in-out">
            {legal.length > 0 && (
              <div className="px-4 pt-[4.5rem] sm:px-6 qs-dash-pad-wide md:pt-4">
                <LegalReacceptBanner documents={legal} />
              </div>
            )}
            {children}
            <footer className="border-t border-white/[0.06] px-4 py-5 qs-dash-pad">
              <p className="text-center text-xs font-medium text-white/35">
                Copyright &copy; 2024-{new Date().getFullYear()}{" "}
                <Link
                  href="https://kotelek.dev"
                  target="_blank"
                  className={`rounded font-semibold text-purple-400 transition-colors duration-200 hover:text-white ${focusRing}`}
                >
                  xKotelek
                </Link>
              </p>
            </footer>
          </div>
        </div>
      </div>
    </I18nProvider>
  );
}
