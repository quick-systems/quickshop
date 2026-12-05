export function createdCredential(data) {
  const credential = data?.credential;
  if (!credential || typeof credential.id !== "string" || typeof credential.value !== "string" || !credential.value) return null;
  return { id: credential.id, value: credential.value, lastUsedAt: null, createdAt: credential.createdAt ?? null };
}

export function maskSecret(value, visible = 8) {
  const text = String(value ?? "");
  if (text.length <= visible) return text;
  return `${text.slice(0, visible)}${"•".repeat(Math.min(24, text.length - visible))}`;
}
