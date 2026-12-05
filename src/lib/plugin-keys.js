import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export const KEY_PREFIX_LENGTH = 8;

const HASH = /^[0-9a-f]{64}$/;

export function hashPluginKey(key) {
  return createHash("sha256").update(String(key), "utf8").digest("hex");
}

const DECOY = hashPluginKey("");

export function pluginKeyPrefix(key) {
  return String(key).slice(0, KEY_PREFIX_LENGTH);
}

export function newPluginKey() {
  const key = randomBytes(32).toString("hex");
  return { key, keyHash: hashPluginKey(key), keyPrefix: pluginKeyPrefix(key) };
}

export function sameKeyHash(candidate, stored) {
  const valid = typeof candidate === "string" && HASH.test(candidate);
  const known = typeof stored === "string" && HASH.test(stored);
  const equal = timingSafeEqual(Buffer.from(valid ? candidate : DECOY, "hex"), Buffer.from(known ? stored : DECOY, "hex"));
  return valid && known && equal;
}
