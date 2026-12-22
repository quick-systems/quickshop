'use client';

import { useSession, signIn, signOut } from 'next-auth/react';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faTriangleExclamation } from "@fortawesome/free-solid-svg-icons";
import { Skeleton } from '@/components/Skeleton';
import { ErrorState, dangerSolidButton, focusRing, primaryButton, secondaryButton } from '@/components/dash/ui';
import { useT } from '@/components/i18n/I18nProvider';

const QUICKPAY_URL = process.env.NEXT_PUBLIC_QUICKPAY_URL || 'https://quickpay.kotelek.dev';

function blockerLines(t, blocker) {
  const items = Array.isArray(blocker?.items) ? blocker.items : [];
  switch (blocker?.code) {
    case 'guild_payouts':
      return {
        title: t('You receive payouts for a Discord server on quickpay'),
        hint: t('Hand payouts over to another account, or ask the server owner to claim them.'),
        links: items.map((item) => ({ href: `${QUICKPAY_URL}/dash/guilds/${encodeURIComponent(item.id)}`, label: item.name || item.id })),
      };
    case 'shops':
      return {
        title: t('You own a shop'),
        hint: t('Delete the shop in its settings first. This permanently deletes its orders, so request the data export on your account page before.'),
        links: items.map((item) => ({ href: `/app/shop/${encodeURIComponent(item.id)}/setup`, label: item.name || item.id })),
      };
    case 'website_subscriptions':
      return {
        title: t('A quickpay website still has an active subscription'),
        hint: t('Cancel the website subscription on quickpay first.'),
        links: items.map((item) => ({ href: `${QUICKPAY_URL}/dash/websites/${encodeURIComponent(item.id)}`, label: item.domain || item.id })),
      };
    case 'pro_subscription':
      return {
        title: t('Your paid plan is still active'),
        hint: t('Cancel your Pro or Network plan from your account page. You can delete the account once the subscription has ended.'),
        links: [{ href: '/app/account', label: t('Manage plan') }],
      };
    case 'open_disputes':
      return {
        title: blocker.count == null ? t('Some sale(s) have an open Stripe dispute') : t.n(blocker.count, '{count} sale(s) have an open Stripe dispute', '{count} sale(s) have an open Stripe dispute'),
        hint: t('Wait until Stripe closes the dispute.'),
        links: [{ href: `${QUICKPAY_URL}/dash/sales`, label: t('Open quickpay sales') }],
      };
    case 'role_subscriptions':
      return {
        title: blocker.count == null ? t('Some member(s) still pay you for a role subscription on quickpay') : t.n(blocker.count, '{count} member(s) still pay you for a role subscription on quickpay', '{count} member(s) still pay you for a role subscription on quickpay'),
        hint: t("Stripe keeps charging them until the subscriptions end. Cancel them now in each server's Subscriptions tab on quickpay, or at the period end and come back once they have ended."),
        links: items.map((item) => ({ href: `${QUICKPAY_URL}/dash/guilds/${encodeURIComponent(item.id)}?tab=subscriptions`, label: `${item.name || item.id} (${item.count})` })),
      };
    case 'pending_withdrawals':
      return {
        title: blocker.count == null ? t('Some payout request(s) are still pending') : t.n(blocker.count, '{count} payout request(s) are still pending', '{count} payout request(s) are still pending'),
        hint: t('Wait until they are paid or rejected.'),
        links: [{ href: `${QUICKPAY_URL}/dash/payouts`, label: t('Open quickpay payouts') }],
      };
    default:
      return { title: t('Something still needs your attention'), hint: '', links: [] };
  }
}

export default function DeletePage() {
  const t = useT();
  const { data: session, status: authStatus } = useSession();
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [blockers, setBlockers] = useState([]);
  const [warnings, setWarnings] = useState([]);
  const [phrase, setPhrase] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [reauth, setReauth] = useState(false);

  const [attempt, setAttempt] = useState(0);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    if (authStatus === 'loading') return;
    if (!session?.user) {
      signIn('discord', { callbackUrl: window.location.href });
      return;
    }

    let cancelled = false;
    fetch('/api/account/deletion', { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data.error) {
          setLoadFailed(true);
        } else {
          setLoadFailed(false);
          setBlockers(Array.isArray(data.blockers) ? data.blockers : []);
          setWarnings(Array.isArray(data.warnings) ? data.warnings : []);
          setPhrase(data.phrase || '');
        }
        setLoaded(true);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadFailed(true);
        setLoaded(true);
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [session, authStatus, attempt]);

  const retry = useCallback(() => {
    setChecking(true);
    setAttempt((value) => value + 1);
  }, []);

  const blocked = blockers.length > 0;
  const buyerSubscriptions = warnings.find((warning) => warning?.code === 'buyer_subscriptions');
  const ready = loaded && !loadFailed && !blocked && phrase && confirm === phrase && !busy;

  const reauthenticate = async () => {
    await signOut({ redirect: false });
    await signIn('discord', { callbackUrl: '/app/account/delete' }, { prompt: 'consent' });
  };

  const remove = async () => {
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/account/deletion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm }),
      });
      const data = await res.json();
      if (data.reauth) {
        setReauth(true);
        setBusy(false);
        return;
      }
      if (Array.isArray(data.blockers)) setBlockers(data.blockers);
      if (data.error) {
        setError(t.api(data.message, 'Could not delete your account.'));
        setBusy(false);
        return;
      }
      await signOut({ callbackUrl: '/' });
    } catch {
      setError(t('Could not delete your account. Please try again.'));
      setBusy(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-20 sm:px-6 qs-dash-pad-wide">
      <div className="qs-rise w-full max-w-xl rounded-2xl border border-red-500/20 qs-surface p-6 sm:p-8">
        <Link href="/app/account" className={`mb-6 inline-flex items-center gap-2 rounded text-xs font-bold text-white/40 transition-colors duration-200 hover:text-white [@media(pointer:coarse)]:-my-3 [@media(pointer:coarse)]:py-3 [@media(pointer:coarse)]:pr-3 ${focusRing}`}>
          <FontAwesomeIcon icon={faArrowLeft} className="text-[10px]" />
          {t('Account')}
        </Link>
        <span className="flex h-12 w-12 items-center justify-center rounded-xl border border-red-500/30 bg-red-500/10 text-lg text-red-400">
          <FontAwesomeIcon icon={faTriangleExclamation} />
        </span>

        <h1 className="mt-6 text-xl font-bold text-white">{t('Delete account')}</h1>
        <p className="mt-2 text-sm font-medium text-white/45">
          {t('quickshop and quickpay share one account, so this closes both. This cannot be undone.')}
        </p>

        <div className="mt-4 space-y-3 text-sm font-medium text-white/40">
          <p>
            {t("{label} your Discord sign-in link and its tokens, every signed-in session on quickshop and quickpay, plugin API keys, your memberships in other people's shops, shop invites sent to you, your pending notices, and your name, email, avatar and Discord username. quickpay website webhooks and redirect addresses are cleared and checkout buttons stop selling.", {
              label: <span className="font-bold text-white/60">{t('Deleted now:')}</span>,
            })}
          </p>
          <p>
            {t('{label} quickpay sales, refunds, disputes, payout handover history and withdrawals, with their amounts, dates and buyer details, because accounting, tax and chargeback rules require them. They stay linked to an anonymous account number, together with your Stripe connected account and Stripe customer ids so late refunds and disputes still work. Your Stripe account itself is not deleted, manage it at Stripe, where the payment records of your shops remain.', {
              label: <span className="font-bold text-white/60">{t('Kept, without your name or email:')}</span>,
            })}
          </p>
          <p>
            {t('{label} quickshop orders. They belong to a shop, and deleting a shop, which you must do before deleting the account, permanently deletes its orders, products, promo codes and uploaded images. Request the data export on your account page first to keep a copy.', {
              label: <span className="font-bold text-white/60">{t('Not kept:')}</span>,
            })}
          </p>
          <p>
            {t('Signing in later with the same Discord account creates a new, empty account. We revoke the Discord authorization when we can, you can also remove quickshop and quickpay under Discord Settings, Authorized Apps.')}
          </p>
        </div>

        {!loaded && (
          <div className="mt-6" aria-label={t('Checking your account')} role="status">
            <Skeleton className="h-3 w-48" />
            <Skeleton className="mt-4 h-10 w-full rounded-xl" />
          </div>
        )}

        {loaded && loadFailed && (
          <div className="mt-6">
            <ErrorState title={t('Your account could not be checked')} text={t('Nothing was deleted. Check your connection and try again.')} onRetry={retry} retrying={checking} />
          </div>
        )}

        {blocked && (
          <div className="qs-fade mt-6 rounded-xl border border-amber-400/30 bg-amber-400/10 p-4" role="status">
            <p className="text-sm font-bold text-amber-200">{t('Before you can delete your account')}</p>
            <ul className="mt-3 space-y-3">
              {blockers.map((blocker, index) => {
                const line = blockerLines(t, blocker);
                return (
                  <li key={`${blocker.code}-${index}`} className="text-sm font-medium text-amber-100/80">
                    <p className="font-bold text-amber-100">{line.title}</p>
                    {line.hint && <p className="mt-1">{line.hint}</p>}
                    {line.links.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                        {line.links.map((link) => (
                          <a key={link.href} href={link.href} className="underline decoration-amber-200/40 hover:text-white [@media(pointer:coarse)]:-my-1 [@media(pointer:coarse)]:py-1">
                            {link.label}
                          </a>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {loaded && !loadFailed && buyerSubscriptions && (
          <p className="mt-6 rounded-xl border border-white/[0.08] bg-white/[0.04] p-4 text-sm font-medium text-white/60">
            {t.n(
              buyerSubscriptions.count,
              'You pay for {count} role subscription(s) in Discord servers. Deleting your account does not cancel them: they keep renewing with the seller until you cancel them with /subscriptions in each server.',
              'You pay for {count} role subscription(s) in Discord servers. Deleting your account does not cancel them: they keep renewing with the seller until you cancel them with /subscriptions in each server.',
            )}
          </p>
        )}

        {reauth && (
          <div className="mt-6 rounded-xl border border-purple-500/30 bg-purple-500/10 p-4">
            <p className="text-sm font-medium text-purple-200">
              {t('For your safety, sign in with Discord again and delete within 10 minutes.')}
            </p>
            <button type="button" onClick={reauthenticate} className={`${primaryButton} qs-press mt-3`}>
              {t('Sign in again')}
            </button>
          </div>
        )}

        {loaded && !loadFailed && phrase && (
          <div className="mt-6">
            <label htmlFor="confirm" className="text-sm font-medium text-white/50">
              {t('Type {phrase} to confirm.', { phrase: <span className="font-mono font-bold text-white">{phrase}</span> })}
            </label>
            <input
              id="confirm"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              disabled={blocked}
              autoComplete="off"
              placeholder={phrase}
              spellCheck={false}
              className="mt-3 w-full rounded-xl border border-white/[0.08] bg-white/5 px-4 py-2.5 text-sm font-medium text-white outline-none transition-colors duration-200 placeholder:text-white/25 focus:border-red-500/40 focus-visible:ring-2 focus-visible:ring-red-500/30 disabled:opacity-40"
            />
            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <button type="button" onClick={remove} disabled={!ready} className={`${dangerSolidButton} qs-press`}>
                {busy && <span className="loader-sm" aria-hidden="true" />}
                {busy ? t('Deleting...') : t('Delete forever')}
              </button>
              <Link href="/app/account" className={secondaryButton}>
                {t('Keep my account')}
              </Link>
            </div>
            {error && <p role="alert" className="mt-3 text-sm font-medium text-red-400">{error}</p>}
          </div>
        )}
      </div>
    </main>
  );
}
