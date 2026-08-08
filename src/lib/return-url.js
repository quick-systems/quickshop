/**
 * Turns a caller-supplied path into an absolute URL on our own origin.
 *
 * Stripe sends the seller back to whatever we hand it, so a path that arrives
 * from the browser cannot be pasted into a return_url as-is: "https://evil.test"
 * or "//evil.test" would turn our billing portal into an open redirect. Only a
 * single-slash path is accepted, and anything else falls back.
 *
 * Sending the seller back where they started also means these URLs cannot rot
 * the way a hardcoded one does - a renamed page changes the path the browser
 * reports, with nothing left pointing at the old name.
 */
export function returnUrlFor(path, base, fallbackPath) {
  const fallback = `${base}${fallbackPath}`;
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) return fallback;
  // Backslashes are read as slashes by some browsers, so "/\evil.test" is a
  // protocol-relative URL in disguise.
  if (path.includes("\\")) return fallback;

  try {
    // Resolved against our own base, so a path that smuggles in an origin
    // cannot land anywhere else.
    const url = new URL(path, base);
    return url.origin === new URL(base).origin ? url.toString() : fallback;
  } catch {
    return fallback;
  }
}
