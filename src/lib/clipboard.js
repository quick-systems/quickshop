export async function copyText(text, target = typeof navigator === "undefined" ? null : navigator) {
  if (!target?.clipboard?.writeText) return false;
  try {
    await target.clipboard.writeText(String(text ?? ""));
    return true;
  } catch {
    return false;
  }
}
