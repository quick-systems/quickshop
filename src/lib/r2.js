import { AwsClient } from "aws4fetch";

/**
 * Cloudflare R2 storage for user-uploaded assets (shop logos today, theme
 * assets later). R2 speaks the S3 API, so a small SigV4 client is all we need.
 *
 * Required env (uploads are disabled until every one is set):
 *   R2_ACCOUNT_ID          Cloudflare account id
 *   R2_ACCESS_KEY_ID       R2 API token access key
 *   R2_SECRET_ACCESS_KEY   R2 API token secret
 *   R2_BUCKET              bucket name
 *   R2_PUBLIC_URL          public base URL for the bucket (custom domain or
 *                          https://<hash>.r2.dev), no trailing slash
 */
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

/** Upload bytes to R2 under `key` and return the public URL. Throws on non-2xx. */
export async function uploadToR2(key, body, contentType) {
  const res = await getClient().fetch(`${endpoint}/${BUCKET}/${key}`, {
    method: "PUT",
    body,
    headers: {
      "Content-Type": contentType,
      // Keys are random per upload, so an object never changes under a key -
      // safe to cache forever.
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });

  if (!res.ok) {
    throw new Error(`R2 upload failed (${res.status})`);
  }

  return `${PUBLIC_URL}/${key}`;
}

/** True only for URLs that live in our own bucket - never touch external URLs. */
export function isR2Url(url) {
  return r2Configured && typeof url === "string" && url.startsWith(`${PUBLIC_URL}/`);
}

/**
 * Delete an object we uploaded, given its public URL. Best-effort: a failure to
 * clean up old storage must never block the user's save, so callers should not
 * await-throw on it. No-op for URLs that are not ours.
 */
export async function deleteFromR2(url) {
  if (!isR2Url(url)) return;

  const key = url.slice(`${PUBLIC_URL}/`.length);
  if (!key) return;

  try {
    await getClient().fetch(`${endpoint}/${BUCKET}/${key}`, { method: "DELETE" });
  } catch (e) {
    console.error("R2 delete failed:", e);
  }
}
