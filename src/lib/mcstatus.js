export async function fetchPlayerCount(address) {
  if (!address) return null;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch(`https://api.mcsrvstat.us/3/${encodeURIComponent(address)}`, {
      signal: ctrl.signal,
      next: { revalidate: 60 },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data?.online) return null;
    return { online: data.players?.online ?? 0, max: data.players?.max ?? null };
  } catch {
    return null;
  }
}
