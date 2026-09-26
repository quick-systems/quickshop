"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useSession, signIn } from "next-auth/react";
import Link from "next/link";
import { usePopup } from "@/components/PopUpContext";
import { useToast } from "@/components/ToastContext";
import { escapeHtml } from "@/lib/utils";
import { RowSkeleton } from "@/components/Skeleton";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faArrowLeft, faCopy, faTrash } from "@fortawesome/free-solid-svg-icons";

export default function Vouchers() {
  const { data: session, status } = useSession();
  const { id } = useParams();
  const { showPopup } = usePopup();
  const { toast } = useToast();

  const [mounted, setMounted] = useState(false);
  const [products, setProducts] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [loadedId, setLoadedId] = useState(null);
  const loading = loadedId !== id;

  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (status === "unauthenticated") signIn("discord", { callbackUrl: window.location.href });
  }, [status]);

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 60);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (status !== "authenticated" || !session?.user?.email) return;
    let active = true;
    Promise.all([
      fetch(`/api/shops/${id}/products`).then((r) => r.json()).catch(() => ({})),
      fetch(`/api/shops/${id}/vouchers`).then((r) => r.json()).catch(() => ({})),
    ]).then(([p, v]) => {
      if (!active) return;
      const products = !p.error && Array.isArray(p.products) ? p.products : [];
      setProducts(products);
      setProductId(products[0]?.id || "");
      setVouchers(!v.error && Array.isArray(v.vouchers) ? v.vouchers : []);
      setLoadedId(id);
    });
    return () => { active = false; };
  }, [status, session?.user?.email, id]);

  const create = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/shops/${id}/vouchers`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, quantity: Number(quantity) }),
      });
      const data = await res.json();
      if (data.error) {
        setError(data.message);
      } else {
        // Re-fetch so the list shows the new codes with product names.
        const v = await fetch(`/api/shops/${id}/vouchers`).then((r) => r.json());
        if (!v.error) setVouchers(v.vouchers);
        toast("Vouchers generated", `${data.created} new voucher${data.created === 1 ? "" : "s"} ready.`, { type: "success" });
      }
    } catch {
      setError("Could not generate vouchers.");
    }
    setBusy(false);
  };

  const copy = (code) => {
    navigator.clipboard.writeText(code);
    toast("Copied", "Voucher code copied to your clipboard.");
  };

  const remove = (voucherId, code) => {
    const doDelete = async () => {
      try {
        const res = await fetch(`/api/vouchers/${voucherId}`, { method: "DELETE" });
        const data = await res.json().catch(() => ({}));
        if (data.error) toast("Couldn't delete voucher", "", { type: "error" });
        else {
          setVouchers((prev) => prev.filter((v) => v.id !== voucherId));
          toast("Voucher deleted", `${code} can no longer be redeemed.`);
        }
      } catch {
        toast("Couldn't delete voucher", "", { type: "error" });
      }
    };

    showPopup(
      "Delete this voucher?",
      `<b>${escapeHtml(code)}</b> will no longer be redeemable. This cannot be undone.`,
      null,
      null,
      doDelete,
      "Delete voucher",
      "Keep it",
      true
    );
  };

  if (status === "loading" || !session?.user?.email) {
    return (
      <div className="flex h-screen items-center justify-center md:pl-72">
        <div className="loader"></div>
      </div>
    );
  }

  const inputClass =
    "w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-medium text-white outline-none transition-colors duration-200 placeholder:text-white/25 focus:border-purple-500/40";

  return (
    <div className="min-h-screen px-6 pb-16 pt-20 md:pl-72 md:pt-10">
      <div
        className={`mx-auto w-full max-w-3xl transition-[opacity,transform] duration-500 ${
          mounted ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0"
        }`}
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-xs tracking-[0.3em] text-purple-500">VOUCHERS</p>
            <h1 className="mt-3 text-3xl font-black text-white">One-time product codes</h1>
          </div>
          <Link
            href={`/app/shop/${id}`}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-bold text-white/80 transition-colors duration-200 hover:border-purple-500/40 hover:text-white"
          >
            <FontAwesomeIcon icon={faArrowLeft} className="mr-2 text-xs" /> Back
          </Link>
        </div>

        <p className="mt-3 text-sm font-medium text-white/40">
          Each voucher is a single code that grants one product when a player redeems it in-game.
        </p>

        {!loading && products.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-white/10 px-6 py-12 text-center">
            <p className="text-sm font-medium text-white/40">Add a product first, then you can generate vouchers for it.</p>
            <Link
              href={`/app/shop/${id}/products/new`}
              className="mt-6 inline-flex rounded-xl bg-purple px-4 py-2 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500"
            >
              Add a product
            </Link>
          </div>
        ) : (
          <form onSubmit={create} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className={`${inputClass} sm:flex-1`}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <input
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              inputMode="numeric"
              placeholder="How many"
              className={`${inputClass} sm:w-32`}
            />
            <button
              type="submit"
              disabled={busy}
              className="shrink-0 cursor-pointer rounded-xl bg-purple px-5 py-2.5 text-sm font-bold text-white transition-colors duration-200 hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Generate
            </button>
          </form>
        )}

        {error && (
          <p className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-400">
            {error}
          </p>
        )}

        <div className="mt-6 grid gap-2">
          {loading && (<><RowSkeleton /><RowSkeleton /><RowSkeleton /></>)}
          {!loading && vouchers.length === 0 && products.length > 0 && (
            <p className="rounded-xl border border-dashed border-white/10 px-4 py-12 text-center text-sm font-medium text-white/30">
              No vouchers yet.
            </p>
          )}
          {!loading && vouchers.map((v) => (
            <div
              key={v.id}
              className={`group flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0d0d0f] p-4 transition-colors duration-200 hover:border-purple-500/40 ${
                v.redeemed ? "opacity-60" : ""
              }`}
            >
              <button onClick={() => copy(v.code)} className="min-w-0 cursor-pointer text-left">
                <span className="flex items-center gap-2 truncate font-mono text-sm font-bold text-white">
                  {v.code}
                  {v.redeemed && (
                    <span className="shrink-0 rounded-full border border-white/15 px-2 py-0.5 text-[10px] font-bold text-white/40">
                      REDEEMED
                    </span>
                  )}
                </span>
                <span className="mt-1 block truncate text-xs font-medium text-white/25">
                  <FontAwesomeIcon icon={faCopy} className="mr-1" />
                  {v.product}
                  {v.redeemed && v.redeemed_by ? ` • by ${v.redeemed_by}` : ""}
                </span>
              </button>
              <button
                onClick={() => remove(v.id, v.code)}
                aria-label="Delete voucher"
                className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-white/10 text-sm text-white/40 transition-colors duration-200 hover:border-red-500/40 hover:text-red-500"
              >
                <FontAwesomeIcon icon={faTrash} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
