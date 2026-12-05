const NICKNAME = /^[A-Za-z0-9_]{1,16}$/;

export const AVATAR_SIZE = 40;
export const MAX_AVATAR_BYTES = 64 * 1024;
export const AVATAR_TIMEOUT_MS = 4000;
export const AVATAR_HOST = "mc-heads.net";

export function validNickname(value) {
  return typeof value === "string" && NICKNAME.test(value);
}

export function avatarPath(nickname) {
  return validNickname(nickname) ? `/api/avatar/${nickname}` : null;
}

export function upstreamAvatarUrl(nickname) {
  return validNickname(nickname) ? `https://${AVATAR_HOST}/avatar/${nickname}/${AVATAR_SIZE}` : null;
}
