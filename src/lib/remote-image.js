const SIGNATURES = {
  "image/png": (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  "image/jpeg": (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  "image/gif": (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38,
  "image/webp": (b) =>
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50,
};

export const RASTER_TYPES = Object.keys(SIGNATURES);
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function allowedImageUrl(raw, hosts) {
  if (typeof raw !== "string" || raw.length > 2048) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    return hosts.has(url.host) ? url : null;
  } catch {
    return null;
  }
}

async function readCapped(body, maxBytes) {
  const reader = body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

export async function fetchImage(raw, { hosts, types = RASTER_TYPES, maxBytes = MAX_IMAGE_BYTES, timeoutMs = 5000 } = {}) {
  const url = allowedImageUrl(raw, hosts ?? new Set());
  if (!url) return null;

  let res;
  try {
    res = await fetch(url, { redirect: "manual", cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    return null;
  }

  const discard = () => res.body?.cancel().catch(() => {});
  if (res.status !== 200 || !res.body) {
    discard();
    return null;
  }

  const contentType = String(res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  if (!types.includes(contentType) || !SIGNATURES[contentType]) {
    discard();
    return null;
  }
  const declared = Number(res.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    discard();
    return null;
  }

  let bytes;
  try {
    bytes = await readCapped(res.body, maxBytes);
  } catch {
    return null;
  }
  if (!bytes || bytes.byteLength < 12 || !SIGNATURES[contentType](bytes)) return null;
  return { bytes, contentType };
}
