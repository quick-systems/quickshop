const NICKNAME = /^[A-Za-z0-9_]{1,16}$/;

export const AVATAR_SIZE = 40;
export const MAX_AVATAR_BYTES = 64 * 1024;
export const AVATAR_TIMEOUT_MS = 4000;
export const AVATAR_HOST = "mc-heads.net";
export const AVATAR_HOSTS = new Set([AVATAR_HOST, "minotar.net"]);
export const DEFAULT_AVATAR = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAOklEQVR4nGOw1pLFihjwSWxtyUZDIAlMUQgCSfz//9/behaED2QAuVAJuHZkY6ESWQ4GaAyEBBxBRAAZQE9HLgN9OAAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));

export function validNickname(value) {
  return typeof value === "string" && NICKNAME.test(value);
}

export function avatarPath(nickname) {
  return validNickname(nickname) ? `/api/avatar/${nickname}` : null;
}

export function upstreamAvatarUrl(nickname) {
  return validNickname(nickname) ? `https://${AVATAR_HOST}/avatar/${nickname}/${AVATAR_SIZE}` : null;
}

export function upstreamAvatarUrls(nickname) {
  if (!validNickname(nickname)) return [];
  return [upstreamAvatarUrl(nickname), `https://minotar.net/helm/${nickname}/${AVATAR_SIZE}`];
}
