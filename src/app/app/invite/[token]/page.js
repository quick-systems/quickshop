"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck, faStore } from "@fortawesome/free-solid-svg-icons";
import { faDiscord } from "@fortawesome/free-brands-svg-icons";

import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ToastContext";
import { RedirectingNotice, pageClass, primaryButton, secondaryButton } from "@/components/dash/ui";
import { msg } from "@/lib/msg";
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/lib/shop-role-names";

export default function InvitePage() {
  const t = useT();
  const { token } = useParams();
  const { status } = useSession();
  const router = useRouter();
  const { toast } = useToast();

  const [invite, setInvite] = useState(null);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState(null);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    fetch(`/api/invites/${token}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) setProblem(d.message || msg("This invitation is no longer valid"));
        else setInvite(d.invite);
        setLoading(false);
      })
      .catch(() => {
        setProblem(msg("This invitation could not be loaded"));
        setLoading(false);
      });
  }, [token]);

  const accept = async () => {
    if (accepting) return;
    setAccepting(true);

    try {
      const res = await fetch(`/api/invites/${token}`, { method: "POST" });
      const data = await res.json();

      if (data.error) {
        toast(t("Couldn't accept the invitation"), t.api(data.message, "Please try again."), { type: "error" });
        setAccepting(false);
        return;
      }

      toast(t("You're in"), t("You now manage {shop}.", { shop: data.shopName }), { type: "success" });
      router.push(`/app/shop/${data.shopId}`);
    } catch {
      toast(t("Couldn't accept the invitation"), t("Please try again."), { type: "error" });
      setAccepting(false);
    }
  };

  if (loading || status === "loading") return <RedirectingNotice status="loading" />;

  return (
    <main className={pageClass}>
      <div className="mx-auto flex min-h-[calc(100vh-12rem)] w-full max-w-md items-center">
        <section className="qs-rise w-full rounded-2xl border border-white/[0.08] qs-surface p-5 sm:p-8">
          {problem ? (
            <>
              <p className="font-mono text-xs tracking-[0.14em] text-purple-500">{t("INVITATION")}</p>
              <h1 className="mt-3 text-2xl font-semibold tracking-[-0.02em] text-white">{t("Invitation unavailable")}</h1>
              <p className="mt-2 text-sm font-medium text-white/45">{t.api(problem)}</p>
              <p className="mt-2 text-sm font-medium text-white/45">
                {t("Invitations expire after a week, and each one can only be used once. Ask the shop owner to send a new one.")}
              </p>
              <Link href="/app" className={`${secondaryButton} mt-6 py-2.5`}>
                {t("Go to your dashboard")}
              </Link>
            </>
          ) : (
            <>
              <div className="flex items-center gap-4">
                {invite.shopLogo ? (
                  <Image
                    src={`/api/image?url=${encodeURIComponent(invite.shopLogo)}`}
                    width={56}
                    height={56}
                    alt=""
                    className="h-14 w-14 shrink-0 rounded-full object-cover"
                    unoptimized
                  />
                ) : (
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-white/[0.08] bg-white/5 text-purple-400" aria-hidden="true">
                    <FontAwesomeIcon icon={faStore} />
                  </span>
                )}
                <div className="min-w-0">
                  <p className="font-mono text-xs tracking-[0.14em] text-purple-500">{t("INVITATION")}</p>
                  <h1 className="mt-1 break-words text-2xl font-semibold tracking-[-0.02em] text-white">{invite.shopName}</h1>
                </div>
              </div>

              <p className="mt-6 text-sm font-medium text-white/60">
                {t("{inviter} invited {invitee} to help manage this shop.", {
                  inviter: invite.invitedBy ? <b className="text-white">{invite.invitedBy}</b> : t("A shop owner"),
                  invitee: <b className="text-white">{invite.invitedWho}</b>,
                })}
              </p>
              <p className="mt-3 text-sm font-medium text-white/45">
                {t("You join as {role}: {access}. Your own account and your own shops stay yours alone.", {
                  role: <b className="text-white">{t(ROLE_LABELS[invite.role] ?? ROLE_LABELS.manager)}</b>,
                  access: t(ROLE_DESCRIPTIONS[invite.role] ?? ROLE_DESCRIPTIONS.manager).toLowerCase(),
                })}
              </p>

              {status === "authenticated" ? (
                <button type="button" onClick={accept} disabled={accepting} className={`${primaryButton} qs-press mt-7 w-full py-3`}>
                  {accepting ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={faCheck} className="text-xs" aria-hidden="true" />}
                  {accepting ? t("Joining...") : t("Accept invitation")}
                </button>
              ) : (
                <button type="button" onClick={() => signIn("discord", { callbackUrl: window.location.href })} className={`${primaryButton} qs-press mt-7 w-full py-3`}>
                  <FontAwesomeIcon icon={faDiscord} aria-hidden="true" />
                  {t("Sign in to accept")}
                </button>
              )}

              <p className="mt-4 text-center text-xs font-medium text-white/40">
                {t("Expires {date}", { date: new Date(invite.expiresAt).toLocaleDateString() })}
              </p>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
