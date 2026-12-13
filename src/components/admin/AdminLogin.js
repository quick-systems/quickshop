"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { FieldError, focusRing, inputBase, panelClass, primaryButton } from "@/components/dash/ui";

export default function AdminLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy) return;

    setBusy(true);
    setError("");

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(
          res.status === 429
            ? "Too many attempts. Wait a minute."
            : data.message || "Incorrect password",
        );
        setPassword("");
        return;
      }

      router.refresh();
    } catch {
      setError("Could not reach the server");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
      <form onSubmit={submit} className={`qs-rise w-full max-w-sm p-6 sm:p-8 ${panelClass}`}>
        <p className="font-mono text-xs tracking-[0.3em] text-purple-500">QUICKSHOP</p>
        <h1 className="mt-3 text-2xl font-black text-white sm:text-3xl">Admin</h1>
        <p className="mt-2 text-sm font-medium text-white/45">Enter the admin password to continue.</p>

        <label className="mt-6 block">
          <span className="sr-only">Admin password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            autoComplete="current-password"
            placeholder="Password"
            aria-invalid={error ? true : undefined}
            className={`${inputBase} py-2.5`}
          />
        </label>

        <FieldError>{error}</FieldError>

        <button type="submit" disabled={busy || !password} className={`${primaryButton} qs-press mt-5 w-full py-2.5`}>
          {busy && <span className="loader-sm" aria-hidden="true" />}
          {busy ? "Checking..." : "Sign in"}
        </button>
        <p className="mt-6 text-xs font-medium text-white/35">
          Managing themes? Theme admins sign in with Discord in the{" "}
          <a href="/admin/themes" className={`rounded font-bold text-white/60 underline-offset-2 transition-colors duration-200 hover:text-white hover:underline ${focusRing}`}>
            Themes section
          </a>
          ; the password does not grant it.
        </p>
      </form>
    </div>
  );
}
