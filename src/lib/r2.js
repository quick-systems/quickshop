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

/** Upload bytes to R2 under `key` and return the public URL. Throws on non-2xx. */
export async function uploadToR2(key, body, contentType) {
  const res = await getClient().fetch(`${endpoint}/${BUCKET}/${key}`, {
    method: "PUT",
    body,
    headers: {
      "Content-Type": contentType,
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
