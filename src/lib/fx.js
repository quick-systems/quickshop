/**
 * Live FX rate between two currencies, via frankfurter.app (free, no key, ECB
 * data - covers every currency quickshop supports). Returns null on failure so
 * callers can skip conversion rather than corrupt prices.
 */
export async function convertRate(from, to) {
  const a = String(from || "").toUpperCase();
  const b = String(to || "").toUpperCase();
  if (!a || !b) return null;
  if (a === b) return 1;

  try {
    const res = await fetch(`https://api.frankfurter.app/latest?from=${a}&to=${b}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    const rate = data?.rates?.[b];
    return typeof rate === "number" && rate > 0 ? rate : null;
  } catch {
    return null;
  }
}
