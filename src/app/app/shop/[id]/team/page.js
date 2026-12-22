"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useId, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCopy, faCrown, faEnvelope, faTrash, faUserPlus, faUsers, faStore, faRightFromBracket } from "@fortawesome/free-solid-svg-icons";
import { faDiscord } from "@fortawesome/free-brands-svg-icons";

import { useT } from "@/components/i18n/I18nProvider";
import { useToast } from "@/components/ToastContext";
import ConfirmDialog from "@/components/ConfirmDialog";
import { RowSkeleton } from "@/components/Skeleton";
import { Badge, EmptyState, ErrorState, PageHeader, Panel, RedirectingNotice, iconButton, iconDangerButton, inputBase, pageClass, primaryButton, shakeClass } from "@/components/dash/ui";
import { copyText } from "@/lib/clipboard";

function PersonRow({ name, email, image, badge, action, index = 0 }) {
  const t = useT();
  return (
    <li style={{ "--i": Math.min(index, 8) }} className="qs-rise flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 sm:gap-4 sm:p-4">
      {image ? (
        <Image src={image} width={40} height={40} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" unoptimized />
      ) : (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-sm font-bold text-white/50" aria-hidden="true">
          {(name || email || "?").slice(0, 1).toUpperCase()}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate font-bold text-white">{name || email || t("Unknown")}</p>
        {email && <p className="truncate font-mono text-xs text-white/35">{email}</p>}
      </div>
      {badge}
      {action}
    </li>
  );
}

export default function TeamPage() {
  const t = useT();
  const { data: session, status } = useSession();
  const { id } = useParams();
  const router = useRouter();
  const { toast } = useToast();
  const inputId = useId();

  const [team, setTeam] = useState(null);
  const [loadState, setLoadState] = useState("loading");
  const [identifier, setIdentifier] = useState("");
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [confirm, setConfirm] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
  }, [status]);

  const load = useCallback(() => {
    return fetch(`/api/shops/${id}/members`, { cache: "no-store" })
      .then((r) => r.json().then((d) => ({ status: r.status, d })))
      .then(({ status: code, d }) => {
        if (code === 404) {
          setLoadState("missing");
          return;
        }
        if (d.error || !d.owner) throw new Error("team");
        setTeam(d);
        setLoadState("ready");
      })
      .catch(() => setLoadState((current) => (current === "ready" ? current : "error")));
  }, [id]);

  useEffect(() => {
    if (status !== "authenticated" || !id) return;
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [status, id, load]);

  const invite = async (event) => {
    event.preventDefault();
    if (inviting) return;
    if (!identifier.trim()) {
      setInviteError(t("Enter an email address or a Discord username."));
      setAttempt((value) => value + 1);
      return;
    }
    setInviting(true);
    setInviteError(null);

    try {
      const res = await fetch(`/api/shops/${id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier }),
      });
      const data = await res.json();

      if (data.error) {
        setInviteError(t.api(data.message, "The invitation could not be sent. Please try again."));
        setAttempt((value) => value + 1);
      } else {
        setIdentifier("");
        if (data.emailed) {
          toast(t("Invitation sent"), t("{name} has an email with the link.", { name: data.invite.label }), { type: "success" });
        } else {
          const copied = await copyText(data.invite.link);
          const lead = data.emailed === null ? t("If they have a quickshop account we have emailed them.") : t("We had no email address for them.");
          toast(t("Invitation created"), `${lead} ${copied ? t("The link is on your clipboard, send it over.") : t("Copy the link from the list and send it over.")}`, { type: "success" });
        }
        load();
      }
    } catch {
      setInviteError(t("The invitation could not be sent. Please try again."));
      setAttempt((value) => value + 1);
    }

    setInviting(false);
  };

  const runConfirm = async () => {
    if (!confirm || confirmBusy) return;
    setConfirmBusy(true);
    try {
      if (confirm.kind === "revoke") {
        const res = await fetch(`/api/shops/${id}/invites/${confirm.invite.id}`, { method: "DELETE" });
        const d = await res.json();
        if (d.error) throw new Error(d.message || "");
        toast(t("Invitation revoked"), t("That link no longer works."));
      } else {
        const member = confirm.member;
        const res = await fetch(`/api/shops/${id}/members/${member.id}`, { method: "DELETE" });
        const d = await res.json();
        if (d.error) throw new Error(d.message || "");
        if (d.left) {
          router.push("/app");
          return;
        }
        toast(t("Removed"), t("{name} no longer manages this shop.", { name: member.name || member.email }));
      }
      setConfirm(null);
      load();
    } catch (error) {
      toast(confirm.kind === "revoke" ? t("Could not revoke it") : t("Could not remove them"), t.api(error?.message, "Please try again."), { type: "error" });
    }
    setConfirmBusy(false);
  };

  const copyInvite = async (link) => {
    if (await copyText(link)) toast(t("Copied"), t("Invitation link copied to your clipboard."));
    else toast(t("Could not copy"), t("Your browser blocked the clipboard."), { type: "error" });
  };

  if (status !== "authenticated") return <RedirectingNotice status={status} />;

  return (
    <main className={pageClass}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        <PageHeader
          back={{ href: `/app/shop/${id}`, label: t("Shop") }}
          eyebrow={t("TEAM")}
          title={t("People on this shop")}
          description={t("Everyone here manages this shop: its products, modes, codes, vouchers and orders. Only the owner can delete the shop or change this list.")}
        />

        {loadState === "loading" ? (
          <div className="mt-4 grid gap-2" aria-label={t("Loading the team")} role="status">
            <RowSkeleton />
            <RowSkeleton />
          </div>
        ) : loadState === "missing" ? (
          <div className="mt-4">
            <EmptyState icon={faStore} title={t("This shop is not available")} text={t("It may have been deleted, or you are no longer on its team.")} action={<Link href="/app" className={primaryButton}>{t("Back to your shops")}</Link>} />
          </div>
        ) : loadState === "error" ? (
          <div className="mt-4">
            <ErrorState title={t("The team could not be loaded")} text={t("Check your connection and try again.")} onRetry={() => { setLoadState("loading"); load(); }} />
          </div>
        ) : (
          <>
            {team.isOwner && (
              <Panel title={t("Invite someone")} description={t("By email address, or by their Discord username. Use the @handle, not their display name.")} className="qs-rise mt-4">
                <form onSubmit={invite} noValidate className="mt-5 flex flex-col gap-2 sm:flex-row">
                  <label htmlFor={inputId} className="sr-only">{t("Email or Discord username")}</label>
                  <input
                    id={inputId}
                    value={identifier}
                    maxLength={254}
                    autoComplete="off"
                    spellCheck={false}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (inviteError) setInviteError(null);
                    }}
                    placeholder={t("teammate@example.com or username")}
                    aria-invalid={Boolean(inviteError)}
                    aria-describedby={inviteError ? `${inputId}-error` : undefined}
                    className={`${inputBase} py-2.5 sm:flex-1 ${inviteError ? `border-red-500/50 ${shakeClass(attempt)}` : ""}`}
                  />
                  <button type="submit" disabled={inviting} className={`${primaryButton} qs-press`}>
                    {inviting ? <span className="loader-sm" aria-hidden="true" /> : <FontAwesomeIcon icon={faUserPlus} className="text-xs" aria-hidden="true" />}
                    {inviting ? t("Sending...") : t("Invite")}
                  </button>
                </form>
                {inviteError && (
                  <p key={attempt} id={`${inputId}-error`} role="alert" className="qs-error-in mt-3 text-xs font-bold text-red-400">
                    {inviteError}
                  </p>
                )}
              </Panel>
            )}

            <Panel title={t("People")} description={t.n(team.members.length + 1, "{count} person can manage this shop.", "{count} people can manage this shop.")} className="qs-rise" style={{ "--i": 1 }}>
              <ul className="mt-5 grid gap-2">
                <PersonRow
                  name={team.owner.name}
                  email={team.owner.email}
                  image={team.owner.image}
                  badge={
                    <Badge tone="pro">
                      <FontAwesomeIcon icon={faCrown} className="text-[9px]" aria-hidden="true" />
                      {t("Owner")}
                    </Badge>
                  }
                />
                {team.members.map((member, index) => (
                  <PersonRow
                    key={member.id}
                    index={index + 1}
                    name={member.name}
                    email={member.email}
                    image={member.image}
                    badge={member.isYou ? <Badge tone="muted">{t("You")}</Badge> : null}
                    action={
                      team.isOwner || member.isYou ? (
                        <button
                          type="button"
                          onClick={() => setConfirm({ kind: "remove", member })}
                          aria-label={member.isYou ? t("Leave this shop") : t("Remove {name}", { name: member.name || member.email })}
                          title={member.isYou ? t("Leave") : t("Remove")}
                          className={iconDangerButton}
                        >
                          <FontAwesomeIcon icon={member.isYou ? faRightFromBracket : faTrash} />
                        </button>
                      ) : null
                    }
                  />
                ))}
              </ul>
              {team.members.length === 0 && (
                <div className="mt-3">
                  <EmptyState icon={faUsers} title={t("Nobody else manages this shop yet")} text={team.isOwner ? t("Invite a teammate above. They get the same tools as you, except deleting the shop.") : undefined} />
                </div>
              )}
            </Panel>

            {team.invites.length > 0 && (
              <Panel title={t("Pending invitations")} description={t("Links stay valid until they are used, revoked or expire.")} className="qs-rise" style={{ "--i": 2 }}>
                <ul className="mt-5 grid gap-2">
                  {team.invites.map((invite) => (
                    <li key={invite.id} className="flex items-center gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3 sm:gap-4 sm:p-4">
                      <FontAwesomeIcon icon={invite.email ? faEnvelope : faDiscord} className="w-4 shrink-0 text-white/35" aria-hidden="true" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-bold text-white">{invite.label}</p>
                        <p className="font-mono text-xs text-white/35">{t("expires {date}", { date: new Date(invite.expiresAt).toLocaleDateString() })}</p>
                      </div>
                      {invite.link && (
                        <button type="button" onClick={() => copyInvite(invite.link)} aria-label={t("Copy the invitation link for {name}", { name: invite.label })} title={t("Copy link")} className={iconButton}>
                          <FontAwesomeIcon icon={faCopy} />
                        </button>
                      )}
                      {team.isOwner && (
                        <button type="button" onClick={() => setConfirm({ kind: "revoke", invite })} aria-label={t("Revoke the invitation for {name}", { name: invite.label })} title={t("Revoke")} className={iconDangerButton}>
                          <FontAwesomeIcon icon={faTrash} />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </Panel>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={confirm?.kind === "remove"}
        title={confirm?.member?.isYou ? t("Leave this shop?") : t("Remove this person?")}
        confirmLabel={confirm?.member?.isYou ? t("Leave shop") : t("Remove them")}
        cancelLabel={t("Cancel")}
        danger
        busy={confirmBusy}
        onConfirm={runConfirm}
        onCancel={() => setConfirm(null)}
      >
        {confirm?.member?.isYou ? (
          t("You lose access to this shop straight away. The owner can invite you back.")
        ) : (
          t("{name} loses access to this shop straight away.", { name: <b className="text-white">{confirm?.member?.name || confirm?.member?.email}</b> })
        )}
      </ConfirmDialog>

      <ConfirmDialog
        open={confirm?.kind === "revoke"}
        title={t("Revoke this invitation?")}
        confirmLabel={t("Revoke")}
        cancelLabel={t("Keep it")}
        danger
        busy={confirmBusy}
        onConfirm={runConfirm}
        onCancel={() => setConfirm(null)}
      >
        {t("The link sent to {name} stops working. You can invite them again later.", { name: <b className="text-white">{confirm?.invite?.label}</b> })}
      </ConfirmDialog>
    </main>
  );
}
