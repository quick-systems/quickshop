import { AwsClient } from "aws4fetch";

const ACCOUNT_ID = process.env.R2_ACCOUNT_ID;
const ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID;
const SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY;
const BUCKET = process.env.R2_BUCKET;
const PUBLIC_URL = (process.env.R2_PUBLIC_URL || "").replace(/\/$/, "");

export const r2Configured = Boolean(
  ACCOUNT_ID && ACCESS_KEY_ID && SECRET_ACCESS_KEY && BUCKET && PUBLIC_URL
);

const endpoint = ACCOUNT_ID ? `https://${ACCOUNT_ID}.r2.cloudflarestorage.com` : null;

let client = null;
function getClient() {
  if (!client) {
    client = new AwsClient({
      accessKeyId: ACCESS_KEY_ID,
      secretAccessKey: SECRET_ACCESS_KEY,
      service: "s3",
      region: "auto",
    });
  }
  return client;
}

export async function uploadToR2(key, body, contentType) {
  const bytes = body instanceof Uint8Array ? body : new Uint8Array(body);
  const signed = await getClient().sign(`${endpoint}/${BUCKET}/${key}`, {
    method: "PUT",
    body: bytes,
    headers: {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
  // Send the bytes ourselves. aws4fetch's own fetch passes a Request whose body is a stream,
  // and inside Next.js route handlers that goes out chunked, without a Content-Length,
  // which R2 refuses with 411 Length Required.
  const res = await fetch(signed.url, { method: "PUT", headers: signed.headers, body: bytes, cache: "no-store" });

  if (!res.ok) {
    throw new Error(`R2 upload failed (${res.status})`);
  }

  return `${PUBLIC_URL}/${key}`;
}

const SHOP_UPLOAD_RE = /^shops\/([A-Za-z0-9_-]{1,64})\/[a-z0-9-]{1,32}\/[A-Za-z0-9_-]{1,64}_[0-9a-f]{16}\.(png|jpg|webp|gif)$/;
const SHOP_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_LIST_PAGES = 100;

function publicBase() {
  try {
    const base = new URL(PUBLIC_URL);
    return base.protocol === "https:" || base.protocol === "http:" ? base : null;
  } catch {
    return null;
  }
}

export function r2KeyOf(url) {
  if (!r2Configured || typeof url !== "string") return null;
  const base = publicBase();
  if (!base) return null;

  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== base.protocol || parsed.host !== base.host) return null;
  if (parsed.username || parsed.password || parsed.search || parsed.hash) return null;

  const prefix = `${PUBLIC_URL}/`;
  if (!url.startsWith(prefix)) return null;
  const key = url.slice(prefix.length);
  if (!key || key.includes("..") || key.includes("%") || key.includes("\\")) return null;
  return key;
}

export function isR2Url(url) {
  return r2KeyOf(url) !== null;
}

export function r2PublicHost() {
  const base = publicBase();
  return base?.protocol === "https:" ? base.host : null;
}

export function shopUploadKey(shopId, kind, name) {
  return `shops/${shopId}/${kind}/${name}`;
}

export function ownShopUploadKey(url, shopId) {
  const key = r2KeyOf(url);
  if (!key || typeof shopId !== "string") return null;
  const match = SHOP_UPLOAD_RE.exec(key);
  return match && match[1] === shopId ? key : null;
}

export async function deleteShopUpload(url, shopId) {
  const key = ownShopUploadKey(url, shopId);
  if (!key) return false;

  try {
    const res = await getClient().fetch(`${endpoint}/${BUCKET}/${key}`, { method: "DELETE" });
    return res.ok;
  } catch (e) {
    console.error("R2 delete failed:", e);
    return false;
  }
}

function xmlText(value) {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

export async function deleteShopUploads(shopId) {
  if (!r2Configured || typeof shopId !== "string" || !SHOP_ID_RE.test(shopId)) return 0;
  const prefix = `shops/${shopId}/`;
  let deleted = 0;
  let token = null;
  let pages = 0;

  try {
    do {
      const query = new URLSearchParams({ "list-type": "2", prefix, "max-keys": "1000" });
      if (token) query.set("continuation-token", token);
      const res = await getClient().fetch(`${endpoint}/${BUCKET}?${query}`, { method: "GET" });
      if (!res.ok) throw new Error(`R2 list failed (${res.status})`);
      const xml = await res.text();

      for (const [, raw] of xml.matchAll(/<Key>([^<]*)<\/Key>/g)) {
        const key = xmlText(raw);
        const match = SHOP_UPLOAD_RE.exec(key);
        if (!match || match[1] !== shopId) continue;
        const removed = await getClient().fetch(`${endpoint}/${BUCKET}/${key}`, { method: "DELETE" });
        if (removed.ok) deleted++;
      }

      const next = /<NextContinuationToken>([^<]*)<\/NextContinuationToken>/.exec(xml);
      token = /<IsTruncated>true<\/IsTruncated>/.test(xml) && next ? xmlText(next[1]) : null;
      pages++;
    } while (token && pages < MAX_LIST_PAGES);
  } catch (e) {
    console.error("R2 shop cleanup failed:", e);
  }
  return deleted;
}
