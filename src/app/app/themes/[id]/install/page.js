"use client";

import { useParams, useRouter } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowUpRightFromSquare, faCheck, faCircleInfo, faCrown, faLock, faStore, faTableColumns } from "@fortawesome/free-solid-svg-icons";

import ConfirmDialog from "@/components/ConfirmDialog";
import PreviewGallery, { PreviewImage } from "@/components/PreviewGallery";
import { useToast } from "@/components/ToastContext";
import { Badge, EmptyState, ErrorState, RedirectingNotice, focusRing, pageClass, panelClass, primaryButton, secondaryButton } from "@/components/dash/ui";
import { galleryPalettes, knownPalette, livePreviewPath, paletteCover, sceneUnion } from "@/lib/gallery";
import { legalFetch } from "@/lib/legal-client";
import { galleryScenes, inUseCounts, installState, sceneFor, sortShopsForInstall, themeBadges, themeTags } from "@/lib/theme-catalog";

const label = "font-mono text-[10px] tracking-[0.3em] text-white/30";

function DetailSkeleton() {
  return (
    <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-5" aria-hidden="true">
      <div className="lg:col-span-3">
        <div className="skeleton aspect-[16/10] w-full rounded-xl" />
        <div className="mt-3 grid grid-cols-5 gap-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="skeleton aspect-[16/10] w-full rounded-lg" />
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-4 lg:col-span-2">
        <div className={`${panelClass} p-6`}>
          <div className="skeleton h-3 w-24" />
          <div className="skeleton mt-4 h-3 w-full" />
          <div className="skeleton mt-2 h-3 w-2/3" />
        </div>
        <div className={`${panelClass} p-6`}>
          <div className="skeleton h-3 w-24" />
          <div className="skeleton mt-4 h-14 w-full rounded-xl" />
          <div className="skeleton mt-2 h-14 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

function ShopRow({ shop, theme, currentName, onInstall, busy, palette, paletteName, onApplyPalette }) {
  const state = installState(shop, theme);
  const shopPalette = shop.themePalette ?? "default";
  const canApply = state.action === "installed" && shop.owned !== false && !theme.locked && galleryPalettes(theme).length > 1 && knownPalette(theme, shopPalette) !== palette;
  const muted = state.action === "owner-only" || state.action === "unavailable";
  return (
    <li className={`flex flex-wrap items-center gap-3 rounded-xl border p-3 transition-colors duration-200 sm:p-4 ${state.action === "installed" ? "border-emerald-500/25 bg-emerald-500/[0.04]" : "border-white/10 bg-white/[0.03]"} ${muted ? "opacity-70" : ""}`}>
      <Image
        src={shop.logo ? `/api/image/?url=${encodeURIComponent(shop.logo)}` : "/logo-2.png"}
        alt=""
        width={40}
        height={40}
        className="h-10 w-10 shrink-0 rounded-full object-cover"
        unoptimized={!!shop.logo}
      />
      <div className="min-w-[9rem] flex-1">
        <p className="truncate font-bold text-white">{shop.name}</p>
        <p className="truncate text-xs font-medium text-white/40">
          {state.action === "installed"
            ? `Uses this theme now${galleryPalettes(theme).length > 1 ? `, ${galleryPalettes(theme).find((item) => item.id === knownPalette(theme, shopPalette))?.name ?? "default"} palette` : ""}`
            : currentName
              ? `Current theme: ${currentName}`
              : "Default quickshop look"}
        </p>
        {state.hint && (state.action === "owner-only" || state.action === "unavailable") && <p className="mt-1 text-[11px] font-medium text-white/35">{state.hint}</p>}
      </div>
      {state.action === "install" ? (
        <button type="button" onClick={() => onInstall(shop)} disabled={busy} className={`${primaryButton} shrink-0 px-3 sm:px-4`} aria-label={`Install ${theme.name} on ${shop.name}`}>
          {busy === shop.id ? (
            <>
              <span className="loader-sm" /> Installing
            </>
          ) : (
            "Install"
          )}
        </button>
      ) : canApply ? (
        <button type="button" onClick={() => onApplyPalette(shop)} disabled={Boolean(busy)} className={`${secondaryButton} min-h-11 shrink-0 px-3 sm:px-4`} aria-label={`Use the ${paletteName} palette on ${shop.name}`}>
          {busy === shop.id ? (
            <>
              <span className="loader-sm" /> Saving
            </>
          ) : (
            `Use ${paletteName}`
          )}
        </button>
      ) : state.action === "installed" ? (
        <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-bold text-emerald-300">
          <FontAwesomeIcon icon={faCheck} className="text-[10px]" /> Installed
        </span>
      ) : (
        <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-xs font-bold text-white/45">
          <FontAwesomeIcon icon={faLock} className="text-[10px]" /> {state.label}
        </span>
      )}
    </li>
  );
}

function Compare({ theme, others }) {
  const [otherId, setOtherId] = useState("");
  const [scene, setScene] = useState(null);
  const other = others.find((item) => item.id === otherId) ?? null;
  const scenes = useMemo(() => (other ? sceneUnion(theme, other) : []), [theme, other]);
  const active = scenes.find((item) => item.scene === scene)?.scene ?? scenes[0]?.scene ?? null;
  const left = active ? sceneFor(theme, active) : null;
  const right = active && other ? sceneFor(other, active) : null;
  const sceneLabel = scenes.find((item) => item.scene === active)?.label ?? "";

  return (
    <section aria-labelledby="qs-compare-title" className={`${panelClass} mt-4 p-5 sm:p-6`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="qs-compare-title" className="flex items-center gap-2 text-sm font-bold text-white">
          <FontAwesomeIcon icon={faTableColumns} className="text-xs text-purple-400" />
          Compare side by side
        </h2>
        <label className="relative">
          <span className="sr-only">Compare with</span>
          <select
            value={otherId}
            onChange={(event) => setOtherId(event.target.value)}
            className="cursor-pointer appearance-none rounded-xl border border-white/10 bg-white/5 py-2 pl-3 pr-8 text-xs font-bold text-white/75 outline-none transition-colors duration-200 hover:border-white/25 focus:border-purple-500/60"
          >
            <option value="" className="bg-[#0d0d0f]">
              Choose a theme
            </option>
            {others.map((item) => (
              <option key={item.id} value={item.id} className="bg-[#0d0d0f]">
                {item.name}
                {item.proOnly ? " (Pro)" : ""}
              </option>
            ))}
          </select>
          <span aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-white/40">
            &#9662;
          </span>
        </label>
      </div>
      {!other ? (
        <p className="mt-3 text-xs font-medium text-white/35">Every theme is captured in the same scenes, so you can compare them one to one.</p>
      ) : (
        <div className="qs-fade mt-4">
          <div role="group" aria-label="Scene" className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
            {scenes.map((item) => (
              <button
                key={item.scene}
                type="button"
                aria-pressed={item.scene === active}
                onClick={() => setScene(item.scene)}
                className={`cursor-pointer whitespace-nowrap rounded-lg border px-3 py-1.5 text-[11px] font-bold transition-colors duration-200 ${focusRing} ${
                  item.scene === active ? "border-purple-500/60 bg-purple-500/15 text-white" : "border-white/10 text-white/50 hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              [theme, left],
              [other, right],
            ].map(([item, shot]) => (
              <figure key={item.id} className="m-0">
                <div className="overflow-hidden rounded-xl border border-white/10">
                  <PreviewImage item={shot} alt={shot ? `${item.name}: ${shot.label}` : ""} sizes="(min-width: 1024px) 30vw, 100vw" />
                </div>
                <figcaption className="mt-2 flex items-center justify-between gap-2 text-xs font-bold text-white/70">
                  <span className="truncate">{item.name}</span>
                  {!shot && <span className="text-white/30">No {sceneLabel.toLowerCase()} preview</span>}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export default function ThemeInstallPage() {
  const { id } = useParams();
  const router = useRouter();
  const { status } = useSession();
  const { toast } = useToast();

  const [theme, setTheme] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [shops, setShops] = useState([]);
  const [state, setState] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  const [index, setIndex] = useState(0);
  const [target, setTarget] = useState(null);
  const [installing, setInstalling] = useState(null);
  const [palette, setPalette] = useState("default");

  useEffect(() => {
    if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
  }, [status]);

  useEffect(() => {
    if (!id || status !== "authenticated") return;
    let active = true;
    Promise.all([
      fetch(`/api/themes/${encodeURIComponent(id)}`, { cache: "no-store" }),
      fetch("/api/shops", { cache: "no-store" }),
      fetch("/api/themes", { cache: "no-store" }).catch(() => null),
    ])
      .then(async ([themeRes, shopsRes, listRes]) => {
        const themeData = await themeRes.json().catch(() => ({}));
        const shopData = await shopsRes.json().catch(() => ({}));
        const listData = listRes ? await listRes.json().catch(() => ({})) : {};
        if (!active) return;
        if (themeRes.status === 404) return setState("missing");
        if (!themeRes.ok || !themeData.theme) return setState("error");
        setTheme(themeData.theme);
        setShops(Array.isArray(shopData.shops) ? shopData.shops : []);
        setCatalog(Array.isArray(listData.themes) ? listData.themes : []);
        setState(shopsRes.ok ? "ready" : "shops-error");
      })
      .catch(() => active && setState("error"));
    return () => {
      active = false;
    };
  }, [id, status, attempt]);

  const retry = useCallback(() => {
    setState("loading");
    setAttempt((value) => value + 1);
  }, []);

  const names = useMemo(() => new Map(catalog.map((item) => [item.id, item.name])), [catalog]);
  const inUse = useMemo(() => inUseCounts(shops), [shops]);
  const scenes = useMemo(() => galleryScenes(theme), [theme]);
  const orderedShops = useMemo(() => (theme ? sortShopsForInstall(shops, theme) : []), [shops, theme]);
  const others = useMemo(() => catalog.filter((item) => item.id !== theme?.id && galleryScenes(item).length > 0), [catalog, theme]);
  const ownsShop = shops.some((shop) => shop.owned !== false);
  const palettes = useMemo(() => galleryPalettes(theme), [theme]);
  const activePalette = theme ? knownPalette(theme, palette) : "default";
  const activeName = palettes.find((item) => item.id === activePalette)?.name ?? "Default";
  const cover = useMemo(() => (theme ? paletteCover(theme, activePalette) : null), [theme, activePalette]);
  const liveHref = theme?.listed ? livePreviewPath(theme.id, activePalette) : null;
  const paletteBody = palettes.length > 1 ? { themePalette: activePalette === "default" ? null : activePalette } : {};

  const applyPalette = async (shop) => {
    if (!theme?.id || installing) return;
    setInstalling(shop.id);
    try {
      const res = await legalFetch(`/api/shops/${encodeURIComponent(shop.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ themePalette: activePalette === "default" ? null : activePalette }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && !data.error) {
        setShops((list) => list.map((item) => (item.id === shop.id ? { ...item, themePalette: data.shop?.themePalette ?? null } : item)));
        toast("Palette updated", `${shop.name} now uses the ${activeName} palette.`, { type: "success" });
      } else {
        toast("Could not change the palette", data.message || "Please try again.", { type: "error" });
      }
    } catch {
      toast("Could not change the palette", "Please try again.", { type: "error" });
    }
    setInstalling(null);
  };

  const install = async () => {
    const shop = target;
    if (!theme?.id || !shop || installing) return;
    setInstalling(shop.id);
    try {
      const res = await legalFetch(`/api/shops/${encodeURIComponent(shop.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: theme.id, ...paletteBody }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && !data.error) {
        setTarget(null);
        setShops((list) => list.map((item) => (item.id === shop.id ? { ...item, theme: theme.id, themePalette: data.shop?.themePalette ?? null } : item)));
        toast("Theme installed", `${theme.name} is now the theme for ${shop.name}.`, { type: "success" });
        router.push(`/app/shop/${shop.id}`);
        return;
      }
      toast("Could not install the theme", data.message || "Please try again.", { type: "error" });
    } catch {
      toast("Could not install the theme", "Please try again.", { type: "error" });
    }
    setTarget(null);
    setInstalling(null);
  };

  if (status !== "authenticated") return <RedirectingNotice status={status} />;

  const back = { href: "/app/themes", label: "Theme store" };

  if (state === "missing" || state === "error") {
    return (
      <div className={pageClass}>
        <div className="mx-auto w-full max-w-3xl">
          <Link href={back.href} className={`${secondaryButton} mb-8`}>
            Back to the theme store
          </Link>
          {state === "missing" ? (
            <EmptyState icon={faStore} title="Theme not found" text="This theme does not exist or is no longer offered." action={<Link href="/app/themes" className={primaryButton}>Browse themes</Link>} />
          ) : (
            <ErrorState title="This theme could not be loaded" text="Check your connection and try again." onRetry={retry} />
          )}
        </div>
      </div>
    );
  }

  const badges = theme ? themeBadges(theme, inUse.get(theme.id) ?? 0) : [];
  const currentTarget = target ? names.get(target.theme) ?? target.theme : null;
  const targetRetired = target ? catalog.find((item) => item.id === target.theme)?.retired : false;

  return (
    <div className={pageClass}>
      <div className="mx-auto w-full max-w-6xl">
        <div className="qs-rise">
          <Link href={back.href} className={`mb-5 inline-flex items-center gap-2 rounded text-xs font-bold text-white/40 transition-colors duration-200 hover:text-white ${focusRing}`}>
            <span aria-hidden="true">&larr;</span> {back.label}
          </Link>
          <p className="font-mono text-xs tracking-[0.3em] text-purple-500">THEME</p>
          {theme ? (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <h1 className="break-words text-2xl font-black text-white sm:text-3xl">{theme.name}</h1>
              <div className="flex flex-wrap gap-1.5">
                {badges.map((badge) => (
                  <Badge key={badge.key} tone={badge.tone}>
                    {badge.label}
                  </Badge>
                ))}
              </div>
            </div>
          ) : (
            <div className="skeleton mt-3 h-9 w-56" />
          )}
        </div>

        {state === "loading" || !theme ? (
          <DetailSkeleton />
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-5">
            <div className="qs-rise min-w-0 lg:col-span-3" style={{ "--i": 1 }}>
              <PreviewGallery
                scenes={scenes}
                name={theme.name}
                index={index}
                onIndexChange={setIndex}
                palettes={palettes}
                palette={activePalette}
                onPaletteChange={setPalette}
                paletteCover={cover}
                liveHref={liveHref}
              />
              {others.length > 0 && scenes.length > 0 && <Compare theme={theme} others={others} />}
            </div>

            <div className="flex min-w-0 flex-col gap-4 lg:col-span-2 lg:sticky lg:top-6 lg:self-start">
              <section className={`qs-rise ${panelClass} p-6`} style={{ "--i": 2 }} aria-labelledby="qs-about-title">
                <h2 id="qs-about-title" className={label}>
                  ABOUT
                </h2>
                <p className="mt-3 text-sm font-medium text-white/60">{theme.data?.description || "No description yet."}</p>
                <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className={label}>AUTHOR</dt>
                    <dd className="mt-1 truncate font-bold text-white">{theme.data?.author || theme.author || "Unknown"}</dd>
                  </div>
                  <div>
                    <dt className={label}>VERSION</dt>
                    <dd className="mt-1 font-mono font-bold text-white">{theme.data?.version || "N/A"}</dd>
                  </div>
                </dl>
                {themeTags(theme).length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {themeTags(theme).map((tag) => (
                      <span key={tag} className="rounded-md bg-white/5 px-2 py-0.5 font-mono text-[10px] text-white/45">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
                {!theme.proOnly && (
                  <a
                    href={`https://github.com/quick-systems/quickshop-themes/tree/main/themes/${encodeURIComponent(theme.id)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`${secondaryButton} mt-5 w-full`}
                  >
                    <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="text-xs" /> View source on GitHub
                  </a>
                )}
              </section>

              <section className={`qs-rise ${panelClass} p-6`} style={{ "--i": 3 }} aria-labelledby="qs-install-title">
                <h2 id="qs-install-title" className={label}>
                  INSTALL ON A SHOP
                </h2>
                <p className="mt-3 flex items-start gap-2 text-xs font-medium text-white/45">
                  <FontAwesomeIcon icon={faCircleInfo} className="mt-0.5 text-[10px] text-purple-400" />
                  The storefront switches right after you confirm. Only the shop owner can change its theme; team members can preview but not install.
                </p>
                {theme.locked && (
                  <div className="mt-4 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-4">
                    <p className="flex items-center gap-2 text-sm font-bold text-amber-200">
                      <FontAwesomeIcon icon={faCrown} className="text-xs" /> Pro theme
                    </p>
                    <p className="mt-1 text-xs font-medium text-white/55">Upgrade your account to Pro to install this theme on your shops.</p>
                    <Link href="/app/account/change-plan" className={`${primaryButton} mt-3`}>
                      See the Pro plan
                    </Link>
                  </div>
                )}
                {state === "shops-error" ? (
                  <div className="mt-4">
                    <ErrorState title="Your shops could not be loaded" onRetry={retry} />
                  </div>
                ) : shops.length === 0 ? (
                  <div className="mt-4">
                    <EmptyState icon={faStore} title="No shops yet" text="Create a shop first, then come back to install this theme." action={<Link href="/app/new" className={primaryButton}>Create a shop</Link>} />
                  </div>
                ) : (
                  <>
                    <ul className="mt-4 flex flex-col gap-2">
                      {orderedShops.map((shop) => (
                        <ShopRow
                          key={shop.id}
                          shop={shop}
                          theme={theme}
                          currentName={shop.theme ? names.get(shop.theme) ?? shop.theme : null}
                          onInstall={setTarget}
                          busy={installing}
                          palette={activePalette}
                          paletteName={activeName}
                          onApplyPalette={applyPalette}
                        />
                      ))}
                    </ul>
                    {!ownsShop && <p className="mt-3 text-xs font-medium text-white/40">You are a team member on these shops. Ask the owner to install the theme.</p>}
                  </>
                )}
              </section>
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(target)}
        title={target ? `Install ${theme?.name} on ${target.name}?` : ""}
        confirmLabel="Install theme"
        busy={Boolean(installing)}
        onConfirm={install}
        onCancel={() => !installing && setTarget(null)}
      >
        <p>
          Your storefront switches to {theme?.name}
          {palettes.length > 1 ? ` with the ${activeName} palette` : ""} as soon as you confirm. Products, orders and settings stay the same.
        </p>
        {currentTarget && <p className="mt-2">Current theme: <span className="font-bold text-white">{currentTarget}</span>.{targetRetired ? " It is retired, so you cannot switch back to it later." : " You can switch back at any time."}</p>}
      </ConfirmDialog>
    </div>
  );
}
