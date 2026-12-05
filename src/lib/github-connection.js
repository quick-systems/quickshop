import { createGithub } from "@/lib/github";
import { oauthConfig } from "@/lib/github-oauth";
import { SecretBoxError, needsRotation, open, seal } from "@/lib/secret-box";

export const CONNECTION_SELECT = {
  userId: true,
  githubUserId: true,
  githubLogin: true,
  tokenCiphertext: true,
  tokenIv: true,
  tokenTag: true,
  keyVersion: true,
  scopes: true,
  createdAt: true,
  updatedAt: true,
  revokedAt: true,
};

export const PUBLIC_CONNECTION_SELECT = {
  userId: true,
  githubLogin: true,
  scopes: true,
  createdAt: true,
  revokedAt: true,
};

const context = (userId) => `github-token:${userId}`;

export function sealToken(userId, token, env = process.env) {
  const box = seal(token, context(userId), env);
  return { tokenCiphertext: box.ciphertext, tokenIv: box.iv, tokenTag: box.tag, keyVersion: box.keyVersion };
}

export function openToken(row, env = process.env) {
  return open({ ciphertext: row.tokenCiphertext, iv: row.tokenIv, tag: row.tokenTag, keyVersion: row.keyVersion }, context(row.userId), env);
}

export function publicConnection(row) {
  if (!row) return { connected: false, login: null, scopes: [], revoked: false, connectedAt: null };
  const revoked = Boolean(row.revokedAt);
  return {
    connected: !revoked,
    login: row.githubLogin,
    scopes: String(row.scopes ?? "")
      .split(/[\s,]+/)
      .filter(Boolean),
    revoked,
    connectedAt: row.createdAt ?? null,
  };
}

export async function loadConnection(prisma, userId, select = CONNECTION_SELECT) {
  return prisma.githubConnection.findUnique({ where: { userId }, select });
}

export async function connectionToken(prisma, userId, env = process.env) {
  const row = await loadConnection(prisma, userId);
  if (!row) return { error: "not_connected" };
  if (row.revokedAt) return { error: "revoked", row };
  let token;
  try {
    token = openToken(row, env);
  } catch (error) {
    if (error instanceof SecretBoxError) return { error: "unreadable", row };
    throw error;
  }
  if (needsRotation({ keyVersion: row.keyVersion }, env)) {
    try {
      await prisma.githubConnection.updateMany({
        where: { userId, keyVersion: row.keyVersion, revokedAt: null },
        data: sealToken(userId, token, env),
      });
    } catch {
      console.error(`GitHub token re-encryption failed for ${userId}`);
    }
  }
  return { token, row };
}

export async function markRevoked(prisma, userId) {
  await prisma.githubConnection.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });
}

export async function revokeGithubGrant(row, { env = process.env, github } = {}) {
  if (!row || row.revokedAt) return false;
  const config = oauthConfig(env);
  if (!config) return false;
  try {
    const accessToken = openToken(row, env);
    return await (github ?? createGithub()).revokeGrant({ clientId: config.clientId, clientSecret: config.clientSecret, accessToken });
  } catch (err) {
    console.error(`GitHub grant revoke failed for ${row.userId}: ${err?.code ?? "error"}`);
    return false;
  }
}
