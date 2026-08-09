export function returnUrlFor(path, base, fallbackPath) {
  const fallback = `${base}${fallbackPath}`;
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) return fallback;
  if (path.includes("\\")) return fallback;

  try {
    const url = new URL(path, base);
    return url.origin === new URL(base).origin ? url.toString() : fallback;
  } catch {
    return fallback;
  }
}
