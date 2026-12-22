import { randomBytes } from "node:crypto";

import { requireUser, ok, fail } from "@/lib/api";
import { rateLimit, tooMany } from "@/lib/ratelimit";
import { r2Configured, shopUploadKey, uploadToR2 } from "@/lib/r2";
import { ROLE_DENIED, shopForCapability } from "@/lib/shop-roles";

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_BODY_BYTES = MAX_BYTES + 64 * 1024;
const UPLOADS_PER_USER_PER_HOUR = 30;
const UPLOADS_PER_SHOP_PER_HOUR = 60;
const KINDS = new Set(["logos", "modes", "products"]);
// Which team capability an upload needs: product and server mode images are catalog work, the store logo is
// part of the store's own look.
const KIND_CAPABILITY = { logos: "storefront", modes: "catalog", products: "catalog" };

const ALLOWED = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

// The first bytes must match the declared type, so nothing is stored under an image type it isn't.
function matchesType(bytes, type) {
  const at = (offset, ...values) => values.every((value, index) => bytes[offset + index] === value);
  if (type === "image/png") return at(0, 0x89, 0x50, 0x4e, 0x47);
  if (type === "image/jpeg") return at(0, 0xff, 0xd8, 0xff);
  if (type === "image/gif") return at(0, 0x47, 0x49, 0x46, 0x38);
  if (type === "image/webp") return at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50);
  return false;
}

async function readCapped(request, limit) {
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks, size);
}

export async function POST(request) {
  const { user, error } = await requireUser();
  if (error) return error;

  if (!r2Configured) return fail("Uploads are not configured on this instance", 503);

  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) return fail("Image must be 2 MB or smaller", 413);

  const perUser = await rateLimit(`upload:${user.id}`, UPLOADS_PER_USER_PER_HOUR, 3600, { failClosed: true });
  if (!perUser.ok) return tooMany(perUser.retryAfter);

  let form;
  try {
    const body = await readCapped(request, MAX_BODY_BYTES);
    if (!body) return fail("Image must be 2 MB or smaller", 413);
    const contentType = request.headers.get("content-type") || "";
    form = await new Response(body, { headers: { "content-type": contentType } }).formData();
  } catch {
    return fail("Expected multipart form data");
  }

  const file = form.get("file");
  if (!file || typeof file === "string") return fail("No file provided");

  const ext = ALLOWED[file.type];
  if (!ext) return fail("Use a PNG, JPG, WEBP or GIF image");
  if (file.size > MAX_BYTES) return fail("Image must be 2 MB or smaller");
  const buffer = Buffer.from(await file.arrayBuffer());
  if (!matchesType(buffer, file.type)) return fail("This file is not a valid PNG, JPG, WEBP or GIF image");

  const kindRaw = String(form.get("kind") || "logos").toLowerCase();
  const kind = KINDS.has(kindRaw) ? kindRaw : "logos";

  const shopField = form.get("shop_id");
  if (typeof shopField !== "string" || !shopField) return fail("Choose the shop this image is for");
  const { shop, denied } = await shopForCapability(shopField, user.id, KIND_CAPABILITY[kind], { id: true });
  if (!shop) return fail("Unknown shop", 404);
  if (denied) return fail(ROLE_DENIED, 403);

  const perShop = await rateLimit(`upload-shop:${shop.id}`, UPLOADS_PER_SHOP_PER_HOUR, 3600, { failClosed: true });
  if (!perShop.ok) return tooMany(perShop.retryAfter);

  const name = `${user.id}_${randomBytes(8).toString("hex")}.${ext}`;
  const key = shopUploadKey(shop.id, kind, name);

  try {
    const url = await uploadToR2(key, buffer, file.type);
    return ok({ url });
  } catch (e) {
    console.error("Upload failed:", e);
    return fail("Upload failed. Please try again.", 502);
  }
}
