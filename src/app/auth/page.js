import Header from "@/components/Header";
import { homeCopy } from "@/content/home/copy";
import { getT } from "@/lib/i18n-server";
import { htmlLang } from "@/lib/locales";
import SignInClient from "./SignInClient";

// The sign-in page is not content: never indexed.
export async function generateMetadata() {
  const t = await getT();
  return { title: t("Sign in"), robots: { index: false, follow: false } };
}

// Speaks the homepage's language. The words come from the server, so the browser does not load the dashboard's.
export default async function AuthPage({ searchParams }) {
  const [t, query] = await Promise.all([getT(), searchParams]);
  const nav = (await homeCopy(t.lang)).nav;
  const error = [query.error].flat()[0];
  const copy = {
    home: t("quickshop home"),
    eyebrow: t("Sign in"),
    title: t("Welcome to quickshop"),
    text: t("Your shops, orders and payouts sit behind your Discord account."),
    button: t("Continue with Discord"),
    note: t("One account for quickshop and quickpay."),
    back: t("Back to homepage"),
  };
  const problem =
    error === "OAuthAccountNotLinked"
      ? t("This email already belongs to an account that this Discord account did not create. Sign in with the Discord account you used before, or contact support to link them.")
      : error && t("Sign in failed: {error}", { error: <span className="font-bold">{error}</span> });
  return (
    <div lang={htmlLang(t.lang)}>
      <Header nav={nav} lang={t.lang} standalone />
      <SignInClient copy={copy} problem={problem} />
    </div>
  );
}
