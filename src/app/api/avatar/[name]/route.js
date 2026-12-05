import { AVATAR_HOSTS, AVATAR_TIMEOUT_MS, DEFAULT_AVATAR, MAX_AVATAR_BYTES, upstreamAvatarUrls } from "@/lib/mc-avatar";
import { fetchImage } from "@/lib/remote-image";

const SAFE_HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "Content-Security-Policy": "default-src 'none'; sandbox",
  "Cross-Origin-Resource-Policy": "same-origin",
};

let warned = false;

function png(bytes, cache) {
  return new Response(bytes, {
    headers: {
      ...SAFE_HEADERS,
      "Content-Type": "image/png",
      "Content-Length": String(bytes.byteLength),
      "Cache-Control": cache,
    },
  });
}

export async function GET(_request, { params }) {
  const { name } = await params;
  const urls = upstreamAvatarUrls(name);
  if (!urls.length) {
    return new Response(null, { status: 404, headers: { ...SAFE_HEADERS, "Cache-Control": "public, max-age=86400" } });
  }

  for (const url of urls) {
    const image = await fetchImage(url, { hosts: AVATAR_HOSTS, types: ["image/png"], maxBytes: MAX_AVATAR_BYTES, timeoutMs: AVATAR_TIMEOUT_MS });
    if (image) return png(image.bytes, "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800");
  }

  if (!warned) {
    warned = true;
    console.warn("avatar upstreams unavailable, serving the default avatar");
  }
  return png(DEFAULT_AVATAR, "public, max-age=300");
}
