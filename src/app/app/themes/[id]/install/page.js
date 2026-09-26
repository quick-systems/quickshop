"use client";

import { useParams, useRouter } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useToast } from "@/components/ToastContext";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faArrowUpRightFromSquare } from "@fortawesome/free-solid-svg-icons";

export default function ThemeInstallPage() {
  const { id } = useParams();
  const router = useRouter();
  const { data: session, status } = useSession();
  const { toast } = useToast();
  const [installing, setInstalling] = useState(null);

  const [theme, setTheme] = useState(null);
  const [previewError, setPreviewError] = useState(false);
  const [shops, setShops] = useState([]);
  const [loadingTheme, setLoadingTheme] = useState(true);
  const [loadingShops, setLoadingShops] = useState(true);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      signIn("discord", { callbackUrl: window.location.href });
    }
  }, [status]);

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 60);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!id || status !== "authenticated") return;

    async function fetchTheme() {
      setLoadingTheme(true);
      try {
        const res = await fetch(`/api/themes/${id}`);
        if (!res.ok) throw new Error("Failed to fetch theme");
        const data = await res.json();
        if (!data.error && data.theme) setTheme(data.theme);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingTheme(false);
      }
    }

    fetchTheme();
  }, [id, status]);

  useEffect(() => {
    if (status !== "authenticated" || !session?.user?.email) return;

    async function fetchShops() {
      setLoadingShops(true);
      try {
        const res = await fetch(
          "/api/shops"
        );
        const data = await res.json();
        if (!data.error && Array.isArray(data.shops)) setShops(data.shops);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingShops(false);
      }
    }

    fetchShops();
  }, [status, session?.user?.email]);

  const installTheme = async (shopId, shopName) => {
    if (!theme?.id || installing) return;
    setInstalling(shopId);
    try {
      const res = await fetch(`/api/shops/${shopId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: theme.id }),
      });
      const data = await res.json();
      if (!data.error) {
        toast("Theme installed", `${theme.name} is now the theme for ${shopName}.`, { type: "success" });
        router.push(`/app/shop/${shopId}`);
        return;
      }
      toast("Couldn't install theme", data.message || "Please try again.", { type: "error" });
    } catch {
      toast("Couldn't install theme", "Please try again.", { type: "error" });
    }
    setInstalling(null);
  };

  if (status === "loading" || status === "unauthenticated") {
    return (
      <div className="flex h-screen items-center justify-center md:pl-72">
        <div className="loader"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
      <div
        className={`mx-auto w-full max-w-5xl transition-[opacity,transform] duration-500 ${
          mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs tracking-[0.3em] text-purple-500">INSTALL THEME</p>
            <h1 className="mt-3 text-3xl font-black text-white">{theme?.name || "Theme"}</h1>
          </div>
          <Link
            href="/app/themes"
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
          >
            <FontAwesomeIcon icon={faArrowLeft} className="mr-2 text-xs" /> Back
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
            <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">PREVIEW</p>

            {loadingTheme ? (
              <div className="loader mt-6"></div>
            ) : theme ? (
              <>
                <div className="mt-4 flex aspect-video w-full items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/5">
                  {!previewError && theme.image ? (
                    <Image unoptimized width={640} height={360}
                      src={theme.image}
                      alt={`${theme.name} preview`}
                      className="h-full w-full object-cover"
                      onError={() => setPreviewError(true)}
                    />
                  ) : (
                    <span className="text-xs font-medium text-white/25">No preview</span>
                  )}
                </div>

                <div className="mt-6 flex flex-col gap-3">
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/5 pb-3">
                    <span className="font-mono text-[10px] tracking-[0.2em] text-white/30">AUTHOR</span>
                    <span className="text-sm font-bold text-white">{theme.data?.author || "Unknown"}</span>
                  </div>
                  <div className="flex items-baseline justify-between gap-2 border-b border-white/5 pb-3">
                    <span className="font-mono text-[10px] tracking-[0.2em] text-white/30">VERSION</span>
                    <span className="font-mono text-sm font-bold text-white">{theme.data?.version || "N/A"}</span>
                  </div>
                  <p className="text-sm font-medium text-white/50">
                    {theme.data?.description || "No description."}
                  </p>
                </div>

                {!theme.proOnly && (
                  <Link
                    href={`https://github.com/quick-systems/quickshop-themes/tree/main/themes/${theme.id}`}
                    target="_blank"
                    className="mt-6 inline-flex rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
                  >
                    <FontAwesomeIcon icon={faArrowUpRightFromSquare} className="mr-2 text-xs" /> View on GitHub
                  </Link>
                )}
              </>
            ) : (
              <p className="mt-4 text-sm font-medium text-red-400">Failed to load this theme.</p>
            )}
          </div>

          <div className="rounded-2xl border border-white/10 bg-[#0d0d0f] p-8">
            <p className="font-mono text-[10px] tracking-[0.3em] text-white/30">INSTALL ON</p>

            <div className="mt-6 grid gap-2">
              {loadingShops && (
                <>
                  <div className="skeleton h-16 w-full rounded-xl" />
                  <div className="skeleton h-16 w-full rounded-xl" />
                </>
              )}
              {!loadingShops && shops.length === 0 && (
                <div className="rounded-xl border border-dashed border-white/10 px-4 py-10 text-center">
                  <p className="text-sm font-medium text-white/30">You have no shops yet.</p>
                  <Link
                    href="/app/new"
                    className="mt-4 inline-flex rounded-xl bg-purple px-4 py-2 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500"
                  >
                    Create a shop
                  </Link>
                </div>
              )}
              {!loadingShops && shops.map((shop) => (
                <div
                  key={shop.id}
                  className="flex items-center gap-4 rounded-xl border border-white/10 bg-white/5 p-4 transition-colors duration-200 hover:border-purple-500/40"
                >
                  <Image
                    src={shop.logo ? `/api/image/?url=${encodeURIComponent(shop.logo)}` : "/logo-2.png"}
                    alt=""
                    width={40}
                    height={40}
                    className="h-10 w-10 rounded-full object-cover"
                    unoptimized={!!shop.logo}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-white">{shop.name}</p>
                    <p className="truncate font-mono text-xs text-white/30">{shop.id}</p>
                  </div>
                  <button
                    onClick={() => installTheme(shop.id, shop.name)}
                    disabled={!!installing}
                    className="shrink-0 cursor-pointer rounded-xl bg-purple px-4 py-2 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {installing === shop.id ? (
                      <><span className="loader-sm mr-2" /> Installing</>
                    ) : (
                      "Install"
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
