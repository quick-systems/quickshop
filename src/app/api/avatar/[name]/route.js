import { AVATAR_HOST, AVATAR_TIMEOUT_MS, MAX_AVATAR_BYTES, upstreamAvatarUrl } from "@/lib/mc-avatar";
import { fetchImage } from "@/lib/remote-image";

const SAFE_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; sandbox",
  "Cross-Origin-Resource-Policy": "same-origin",
};

const HOSTS = new Set([AVATAR_HOST]);

function missing(cache) {
  return new Response(null, { status: 404, headers: { ...SAFE_HEADERS, "Cache-Control": cache } });
}

export async function GET(_request, { params }) {
  const { name } = await params;
  const url = upstreamAvatarUrl(name);
  if (!url) return missing("public, max-age=86400");

  const image = await fetchImage(url, { hosts: HOSTS, types: ["image/png"], maxBytes: MAX_AVATAR_BYTES, timeoutMs: AVATAR_TIMEOUT_MS });
  if (!image) return missing("public, max-age=300");

  return new Response(image.bytes, {
    headers: {
      ...SAFE_HEADERS,
      "Content-Type": "image/png",
      "Content-Length": String(image.bytes.byteLength),
      "Cache-Control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800",
    },
  });
}
