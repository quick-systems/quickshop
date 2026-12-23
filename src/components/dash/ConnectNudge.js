"use client";

// A banner for the pages a new seller passes through right before the store can deliver (the product list, after
// the first product is saved): until a plugin has polled for the shop, it points at the connect guide. It renders
// nothing while it loads, when the request fails, and once the server is connected.
import { useEffect, useState } from "react";
import Link from "next/link";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowRight, faPlug } from "@fortawesome/free-solid-svg-icons";
import { useT } from "@/components/i18n/I18nProvider";
import { focusRing } from "@/components/dash/ui";

export default function ConnectNudge({ shopId, className = "" }) {
    const t = useT();
    const [show, setShow] = useState(false);

    useEffect(() => {
        if (!shopId) return;
        const controller = new AbortController();
        fetch(`/api/shops/${encodeURIComponent(shopId)}`, { signal: controller.signal, cache: "no-store" })
            .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
            .then(({ ok, data }) => {
                if (controller.signal.aborted) return;
                setShow(Boolean(ok && data?.shop && !data.shop.last_plugin_at));
            })
            .catch(() => {});
        return () => controller.abort();
    }, [shopId]);

    if (!show) return null;
    return (
        <Link
            href={`/app/shop/${shopId}/servers/connect`}
            className={`qs-rise qs-press group flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-purple-500/40 qs-surface p-4 hover:border-purple-500 sm:p-5 ${focusRing} ${className}`}
        >
            <span className="flex min-w-0 items-center gap-4">
                <span className="qs-ping relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-500/15 text-purple-300" aria-hidden="true">
                    <FontAwesomeIcon icon={faPlug} />
                </span>
                <span className="min-w-0">
                    <span className="block text-sm font-bold text-white">{t("Next: connect your Minecraft server")}</span>
                    <span className="mt-0.5 block text-xs font-medium text-white/45">
                        {t("Players can buy, but the plugin on your server is what hands the items out. It takes about five minutes.")}
                    </span>
                </span>
            </span>
            <span className="flex items-center gap-2 text-sm font-bold text-purple-300 transition-colors duration-200 group-hover:text-white">
                {t("Start the guide")}
                <FontAwesomeIcon icon={faArrowRight} className="text-xs transition-transform duration-300 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
            </span>
        </Link>
    );
}
