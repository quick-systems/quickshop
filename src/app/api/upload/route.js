import { randomBytes } from "node:crypto";

import { requireUser, ok, fail } from "@/lib/api";
import { r2Configured, uploadToR2 } from "@/lib/r2";

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

// Raster only. SVG is intentionally excluded: it can carry scripts, and these
// assets are shown to shoppers.
const ALLOWED = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

/** Uploads an image to R2 and returns its public URL. */
export async function POST(request) {
  const { user, error } = await requireUser();
  if (error) return error;

  if (!r2Configured) return fail("Uploads are not configured on this instance", 503);

  let form;
  try {
    form = await request.formData();
  } catch {
    return fail("Expected multipart form data");
  }

  const file = form.get("file");
  if (!file || typeof file === "string") return fail("No file provided");

  const ext = ALLOWED[file.type];
  if (!ext) return fail("Use a PNG, JPG, WEBP or GIF image");
  if (file.size > MAX_BYTES) return fail("Image must be 2 MB or smaller");

  // `kind` namespaces assets so theme uploads (banners, icons) can share this
  // route later without colliding with logos.
  const kindRaw = String(form.get("kind") || "logos").toLowerCase();
  const kind = /^[a-z0-9-]{1,32}$/.test(kindRaw) ? kindRaw : "logos";

  const key = `${kind}/${user.id}_${randomBytes(8).toString("hex")}.${ext}`;

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const url = await uploadToR2(key, buffer, file.type);
    return ok({ url });
  } catch (e) {
    console.error("Upload failed:", e);
    return fail("Upload failed. Please try again.", 502);
  }
}
