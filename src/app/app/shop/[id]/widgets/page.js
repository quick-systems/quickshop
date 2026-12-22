"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { signIn, useSession } from "next-auth/react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUpRightFromSquare } from "@fortawesome/free-solid-svg-icons";

import ConfirmDialog from "@/components/ConfirmDialog";
import { PageSkeleton } from "@/components/Skeleton";
import { useToast } from "@/components/ToastContext";
import { useT } from "@/components/i18n/I18nProvider";
import useUnsavedGuard from "@/components/useUnsavedGuard";
import { PlanLock, UpgradePrompt, isPlanDenial } from "@/components/dash/UpgradePrompt";
import { ErrorState, PageHeader, Panel, Switch, fieldLabel, inputBase, pageClass, primaryButton, secondaryButton, segmentClass, segmentGroup } from "@/components/dash/ui";
import { formatMoney } from "@/lib/currencies";
import { msg } from "@/lib/msg";
import { WIDGET_LIMITS, maskNickname } from "@/lib/store-widgets";

const TONES = [
  { id: "info", label: msg("widget-tone::Info"), bar: "bg-purple-500/20 border-purple-500/40" },
  { id: "sale", label: msg("widget-tone::Sale"), bar: "bg-emerald-500/20 border-emerald-500/40" },
  { id: "warning", label: msg("widget-tone::Warning"), bar: "bg-amber-500/20 border-amber-500/40" },
];

const DISCLOSURES = [
  { id: "percent", label: msg("Only the percentage") },
  { id: "amount", label: msg("Amount raised and target") },
];

const SAMPLE = [
  { product: "VIP", nickname: "Steve_", ago: msg("2 minutes ago") },
  { product: "Diamond key", nickname: "Alex", ago: msg("1 hour ago") },
  { product: "Starter kit", nickname: "Notch99", ago: msg("yesterday") },
];

// datetime-local works in the seller's own time zone; the API stores the instant in UTC.
function toLocalInput(iso) {
  if (!iso) return "";
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function fromLocalInput(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

function fromServer(storefront) {
  const { announcement: a, goal: g, recent: r, community: c } = storefront;
  return {
    announcement: { enabled: a.enabled, text: a.text, link: a.link ?? "", linkLabel: a.linkLabel, tone: a.tone, dismissible: a.dismissible, startsAt: toLocalInput(a.startsAt), endsAt: toLocalInput(a.endsAt) },
    goal: { enabled: g.enabled, title: g.title, target: g.target == null ? "" : String(g.target), disclosure: g.disclosure },
    recent: { enabled: r.enabled, count: r.count, hideNames: r.hideNames },
    community: { discord: c.discord ?? "", address: c.address },
  };
}

function toPayload(draft) {
  const a = draft.announcement;
  return {
    announcement: { ...a, link: a.link.trim() || null, startsAt: fromLocalInput(a.startsAt), endsAt: fromLocalInput(a.endsAt) },
    goal: { ...draft.goal, target: draft.goal.target.trim() === "" ? null : draft.goal.target.trim() },
    recent: { ...draft.recent, count: Number(draft.recent.count) },
    community: { discord: draft.community.discord.trim() || null, address: draft.community.address.trim() },
  };
}

function Row({ title, hint, children }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className={fieldLabel}>{title}</p>
        {hint && <p className="mt-1 text-[11px] font-medium text-white/35">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className={fieldLabel}>{label}</span>
      {children}
      {hint && <span className="text-[11px] font-medium text-white/35">{hint}</span>}
    </label>
  );
}

export default function ShopWidgets() {
  const t = useT();
  const { status } = useSession();
  const { id } = useParams();
  const { toast } = useToast();
  const [info, setInfo] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState(null);
  const [saved, setSaved] = useState(null);
  const [busy, setBusy] = useState(false);
  const [denial, setDenial] = useState(null);
  const [error, setError] = useState(null);
  const [confirmOff, setConfirmOff] = useState(null);
  const denialRef = useRef(null);

  useEffect(() => {
    if (status === "unauthenticated") {
      signIn("discord", { callbackUrl: window.location.href });
      return undefined;
    }
    if (status !== "authenticated") return undefined;
    let active = true;
    fetch(`/api/shops/${encodeURIComponent(id)}/storefront`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.error) {
          setLoadError(data.message || msg("Could not load the widgets."));
          return;
        }
        const loaded = fromServer(data.storefront);
        setInfo(data);
        setDraft(loaded);
        setSaved(loaded);
        setLoadError(null);
      })
      .catch(() => active && setLoadError(msg("Could not load the widgets.")));
    return () => {
      active = false;
    };
  }, [status, id, attempt]);

  const payload = useMemo(() => (draft ? toPayload(draft) : null), [draft]);
  const dirty = Boolean(draft && saved && JSON.stringify(payload) !== JSON.stringify(toPayload(saved)));
  const guard = useUnsavedGuard(dirty && !busy);

  useEffect(() => {
    if (denial) denialRef.current?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [denial]);

  const set = (part, patch) => setDraft((current) => ({ ...current, [part]: { ...current[part], ...patch } }));
  // After a downgrade a saved paid widget keeps showing; turning it off is fine but turning it back on needs the
  // plan again, so that one switch asks first.
  const turn = (part, value) => (value || info.features.advancedAppearance ? set(part, { enabled: value }) : setConfirmOff(part));

  const save = async () => {
    if (busy || !dirty) return;
    setBusy(true);
    setDenial(null);
    setError(null);
    try {
      const res = await fetch(`/api/shops/${encodeURIComponent(id)}/storefront`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storefront: payload }),
      });
      const data = await res.json().catch(() => ({ error: true, message: msg("Could not save. Please try again.") }));
      if (isPlanDenial(data)) setDenial(data);
      else if (data.error) {
        setError(data.message);
        toast(t("Couldn't save"), t.api(data.message), { type: "error" });
      } else {
        const next = fromServer(data.storefront);
        setInfo(data);
        setDraft(next);
        setSaved(next);
        toast(t("Widgets saved"), t("Your store shows the changes now."), { type: "success" });
      }
    } catch {
      toast(t("Couldn't save"), t("Please try again."), { type: "error" });
    }
    setBusy(false);
  };

  if (loadError) {
    return (
      <main className={pageClass}>
        <div className="mx-auto w-full max-w-5xl">
          <ErrorState
            title={t("The widgets could not be loaded")}
            text={t.api(loadError)}
            onRetry={() => {
              setLoadError(null);
              setAttempt((value) => value + 1);
            }}
          />
        </div>
      </main>
    );
  }
  if (!info || !draft) return <PageSkeleton rows={4} wide />;

  const { announcement: a, goal: g, recent: r, community: c } = draft;
  const features = info.features;
  const tone = TONES.find((item) => item.id === a.tone) ?? TONES[0];
  const zone = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "";
  const target = Number(String(g.target).replace(",", "."));
  const percent = target > 0 ? Math.min(999, Math.floor((info.raised / target) * 100)) : 0;

  return (
    <main className={pageClass}>
      <div className="mx-auto w-full max-w-5xl">
        <PageHeader
          back={{ href: `/app/shop/${id}`, label: t("Shop") }}
          eyebrow={t("WIDGETS")}
          title={t("Store widgets")}
          description={t("Small extras on your store: an announcement bar, a monthly goal, recent purchases and a Discord button.")}
          actions={
            <>
              <Link href={`/shop/${id}`} target="_blank" rel="noopener noreferrer" className={secondaryButton}>
                <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" aria-hidden="true" /> {t("View store")}
              </Link>
              <button type="button" className={primaryButton} disabled={busy || !dirty} onClick={save}>
                {busy ? t("Saving...") : t("Save")}
              </button>
            </>
          }
        />

        <div ref={denialRef}>{denial && <UpgradePrompt denial={denial} onDismiss={() => setDenial(null)} className="mt-6" />}</div>
        {error && !denial && (
          <p role="alert" className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-200">
            {t.api(error)}
          </p>
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <Panel
            title={t("Announcement bar")}
            description={t("A short line at the top of every store page, for a sale, an event or news.")}
            actions={<Switch checked={a.enabled} onChange={(value) => set("announcement", { enabled: value })} aria-label={t("Show the announcement bar")} />}
          >
            <div className="mt-5 flex flex-col gap-4">
              <div className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border px-10 py-2 text-center text-sm font-bold text-white ${tone.bar}`} aria-hidden="true">
                <span className="break-words">{a.text || t("Your announcement")}</span>
                {a.link.trim() && <span className="whitespace-nowrap underline">{a.linkLabel || t("Learn more")}</span>}
              </div>
              <Field label={t("Text")} hint={t("{count} of {max} characters", { count: a.text.length, max: WIDGET_LIMITS.text })}>
                <input className={inputBase} value={a.text} maxLength={WIDGET_LIMITS.text} onChange={(event) => set("announcement", { text: event.target.value })} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("Link (optional)")}>
                  <input className={inputBase} type="url" inputMode="url" placeholder="https://" value={a.link} onChange={(event) => set("announcement", { link: event.target.value })} />
                </Field>
                <Field label={t("Link text")}>
                  <input className={inputBase} value={a.linkLabel} maxLength={WIDGET_LIMITS.linkLabel} placeholder={t("Learn more")} onChange={(event) => set("announcement", { linkLabel: event.target.value })} />
                </Field>
              </div>
              <div>
                <p className={`mb-1.5 ${fieldLabel}`}>{t("Style")}</p>
                <div role="group" aria-label={t("Style")} className={segmentGroup}>
                  {TONES.map((item) => (
                    <button key={item.id} type="button" aria-pressed={a.tone === item.id} className={segmentClass(a.tone === item.id)} onClick={() => set("announcement", { tone: item.id })}>
                      {t(item.label)}
                    </button>
                  ))}
                </div>
              </div>
              <Row title={t("Buyers can close it")} hint={t("Closed stays closed in that browser until you change the text.")}>
                <Switch checked={a.dismissible} onChange={(value) => set("announcement", { dismissible: value })} aria-label={t("Buyers can close it")} />
              </Row>
              <div className="flex flex-col gap-3 rounded-xl border border-white/[0.06] p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className={fieldLabel}>{t("Schedule")}</p>
                  {!features.scheduledPromotions && <PlanLock plan="PRO" />}
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label={t("Starts")}>
                    <input className={inputBase} type="datetime-local" value={a.startsAt} onChange={(event) => set("announcement", { startsAt: event.target.value })} />
                  </Field>
                  <Field label={t("Ends")}>
                    <input className={inputBase} type="datetime-local" value={a.endsAt} onChange={(event) => set("announcement", { endsAt: event.target.value })} />
                  </Field>
                </div>
                <p className="text-[11px] font-medium text-white/35">{t("Times are in your time zone ({zone}). Leave both empty to show it all the time.", { zone })}</p>
                {(a.startsAt || a.endsAt) && (
                  <button type="button" className={`${secondaryButton} self-start`} onClick={() => set("announcement", { startsAt: "", endsAt: "" })}>
                    {t("Remove the schedule")}
                  </button>
                )}
              </div>
            </div>
          </Panel>

          <Panel
            title={t("Monthly goal")}
            description={t("A progress bar toward a sales goal for this month. It resets on the 1st (UTC) and counts paid orders that were not refunded.")}
            actions={
              <div className="flex items-center gap-3">
                {!features.advancedAppearance && <PlanLock plan="PRO" />}
                <Switch checked={g.enabled} onChange={(value) => turn("goal", value)} aria-label={t("Show the monthly goal")} />
              </div>
            }
          >
            <div className="mt-5 flex flex-col gap-4">
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4" aria-hidden="true">
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-bold text-white">{g.title || t("Monthly goal")}</p>
                  <p className="text-xs font-semibold text-white/55">
                    {g.disclosure === "amount" && target > 0 ? `${formatMoney(info.raised, info.currency)} / ${formatMoney(target, info.currency)}` : `${percent}%`}
                  </p>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-gradient-to-r from-purple to-purple-400" style={{ width: `${Math.min(100, percent)}%` }} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("Title")}>
                  <input className={inputBase} value={g.title} maxLength={WIDGET_LIMITS.goalTitle} placeholder={t("Monthly goal")} onChange={(event) => set("goal", { title: event.target.value })} />
                </Field>
                <Field label={t("Target ({currency})", { currency: info.currency })}>
                  <input className={inputBase} inputMode="decimal" value={g.target} placeholder="1000" onChange={(event) => set("goal", { target: event.target.value })} />
                </Field>
              </div>
              <div>
                <p className={`mb-1.5 ${fieldLabel}`}>{t("What buyers see")}</p>
                <div role="group" aria-label={t("What buyers see")} className={segmentGroup}>
                  {DISCLOSURES.map((item) => (
                    <button key={item.id} type="button" aria-pressed={g.disclosure === item.id} className={segmentClass(g.disclosure === item.id)} onClick={() => set("goal", { disclosure: item.id })}>
                      {t(item.label)}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[11px] font-medium text-white/35">
                  {g.disclosure === "amount" ? t("Buyers see how much was raised this month and the target.") : t("Buyers see only the percentage, never an amount.")}
                </p>
              </div>
            </div>
          </Panel>

          <Panel
            title={t("Recent purchases")}
            description={t("The latest purchases of the last 30 days: product, a partly hidden nickname and when. Never emails, prices or order numbers.")}
            actions={
              <div className="flex items-center gap-3">
                {!features.advancedAppearance && <PlanLock plan="PRO" />}
                <Switch checked={r.enabled} onChange={(value) => turn("recent", value)} aria-label={t("Show recent purchases")} />
              </div>
            }
          >
            <div className="mt-5 flex flex-col gap-4">
              <ul className="flex flex-col gap-2 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 text-sm" aria-hidden="true">
                {SAMPLE.slice(0, Math.min(3, Number(r.count) || 1)).map((row) => (
                  <li key={row.product} className="flex items-baseline justify-between gap-3 text-white/80">
                    <span>
                      {r.hideNames
                        ? t("Someone bought {product}", { product: row.product })
                        : t("{name} bought {product}", { name: maskNickname(row.nickname), product: row.product })}
                    </span>
                    <span className="whitespace-nowrap text-xs text-white/35">{t(row.ago)}</span>
                  </li>
                ))}
              </ul>
              <Field label={t("How many to show")}>
                <select className={inputBase} value={r.count} onChange={(event) => set("recent", { count: Number(event.target.value) })}>
                  {Array.from({ length: WIDGET_LIMITS.recentMax }, (_, index) => index + 1).map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </Field>
              <Row title={t("Hide nicknames")} hint={t("Shows \"Someone bought...\" instead of a partly hidden nickname.")}>
                <Switch checked={r.hideNames} onChange={(value) => set("recent", { hideNames: value })} aria-label={t("Hide nicknames")} />
              </Row>
            </div>
          </Panel>

          <Panel
            title={t("Community")}
            description={t("A Join Discord button next to the server address, in the store's server address section.")}
          >
            <div className="mt-5 flex flex-col gap-4">
              <Field label={t("Discord invite")} hint={t("A discord.gg or discord.com/invite link.")}>
                <input className={inputBase} type="url" inputMode="url" placeholder="https://discord.gg/yourserver" value={c.discord} onChange={(event) => set("community", { discord: event.target.value })} />
              </Field>
              <Field
                label={t("Address players copy")}
                hint={info.networkIp ? t("Leave empty to use {address} from your settings.", { address: info.networkIp }) : t("Shown with a copy button. Your settings have no server address yet.")}
              >
                <input className={inputBase} value={c.address} maxLength={WIDGET_LIMITS.address} placeholder={info.networkIp ?? "play.example.net"} onChange={(event) => set("community", { address: event.target.value })} />
              </Field>
            </div>
          </Panel>
        </div>

        <p className="mt-6 text-xs font-medium text-white/35">
          {t("The goal and recent purchases sit around the products. Move them under Look, Sections.")}{" "}
          <Link href={`/app/shop/${id}/look`} className="font-semibold text-white/60 underline hover:text-white">
            {t("Open Look")}
          </Link>
        </p>
      </div>

      <ConfirmDialog
        open={Boolean(confirmOff)}
        title={t("Turn this widget off?")}
        confirmLabel={t("Turn off")}
        cancelLabel={t("Keep it")}
        onConfirm={() => {
          set(confirmOff, { enabled: false });
          setConfirmOff(null);
        }}
        onCancel={() => setConfirmOff(null)}
      >
        <p>{t("Your plan no longer includes it, so turning it back on needs Pro.")}</p>
      </ConfirmDialog>
      <ConfirmDialog open={Boolean(guard.leaving)} title={t("Leave without saving?")} confirmLabel={t("Leave without saving")} cancelLabel={t("Stay here")} danger onConfirm={guard.leave} onCancel={guard.stay}>
        <p>{t("Your widget changes are not saved yet. If you leave now they are lost.")}</p>
      </ConfirmDialog>
    </main>
  );
}
