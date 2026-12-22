import { msg } from "@/lib/msg";

export function createdCredential(data) {
  const credential = data?.credential;
  if (!credential || typeof credential.id !== "string" || typeof credential.value !== "string" || !credential.value) return null;
  return {
    id: credential.id,
    value: credential.value,
    prefix: typeof credential.prefix === "string" ? credential.prefix : credential.value.slice(0, 8),
    shopId: credential.shopId ?? null,
    shopName: credential.shopName ?? null,
    lastUsedAt: null,
    createdAt: credential.createdAt ?? null,
  };
}

export function maskSecret(value, visible = 8) {
  const text = String(value ?? "");
  if (text.length <= visible) return text;
  return `${text.slice(0, visible)}${"•".repeat(Math.min(24, text.length - visible))}`;
}

export function maskedKey(prefix) {
  return `${String(prefix ?? "")}${"•".repeat(24)}`;
}

export function keyScope(credential) {
  if (!credential?.shopId) return msg("All your shops");
  return `Only ${credential.shopName || credential.shopId}`;
}

export function usableForShop(credentials, shopId) {
  return (credentials ?? []).filter((credential) => !credential?.shopId || credential.shopId === shopId);
}
