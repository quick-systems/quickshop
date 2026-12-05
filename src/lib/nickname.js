export const NICKNAME_MESSAGE = "Enter your in-game username: 3 to 16 letters, digits or underscores";

const NICKNAME_RULES = {
  MINECRAFT: /^[A-Za-z0-9_]{3,16}$/,
};

export function parseNickname(value, game = "MINECRAFT") {
  const rule = NICKNAME_RULES[game];
  if (!rule || typeof value !== "string") return null;
  const nickname = value.trim();
  return rule.test(nickname) ? nickname : null;
}
