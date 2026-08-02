import { prisma } from "@/lib/prisma";

/**
 * Mirrors the public quickshop-themes repo into the database.
 *
 * Each theme is a folder under themes/<id>/ with a theme.json (metadata) and a
 * style.css (the actual theme). Only free themes live in the repo; Pro themes
 * are seeded straight into the DB (source "internal") and never appear publicly.
 * The app reads themes from the DB, which is fast and offline-safe.
 */
const REPO = "quick-systems/quickshop-themes";
const BRANCH = "main";
const RAW = `https://raw.githubusercontent.com/${REPO}/${BRANCH}`;

// Optional: repo theme ids to gate behind Pro (Pro themes normally live only in
// the DB, so this is usually empty).
const PRO_THEME_IDS = new Set(
  (process.env.PRO_THEME_IDS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
);

function githubHeaders() {
  const headers = { Accept: "application/vnd.github+json" };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return headers;
}

export async function syncThemes() {
  // Each subdirectory of themes/ is one theme.
  const listRes = await fetch(`https://api.github.com/repos/${REPO}/contents/themes?ref=${BRANCH}`, {
    headers: githubHeaders(),
    next: { revalidate: 0 },
  });
  if (!listRes.ok) throw new Error(`GitHub listing failed: ${listRes.status}`);

  const entries = await listRes.json();
  const dirs = entries.filter((e) => e.type === "dir");

  const results = [];
  for (const dir of dirs) {
    const id = dir.name;
    try {
      const [metaRes, cssRes] = await Promise.all([
        fetch(`${RAW}/themes/${id}/theme.json`, { next: { revalidate: 0 } }),
        fetch(`${RAW}/themes/${id}/style.css`, { next: { revalidate: 0 } }),
      ]);
      if (!metaRes.ok || !cssRes.ok) continue;

      const meta = await metaRes.json();
      const css = await cssRes.text();

      const data = {
        author: meta.author || null,
        version: meta.version || null,
        description: meta.description || null,
        // Layout + motion options (hero, columns, cardStyle, glow, animate).
        config: meta.config && typeof meta.config === "object" ? meta.config : null,
        css,
      };

      const fields = {
        name: meta.name || id,
        author: meta.author || null,
        image: `${RAW}/themes/${id}/preview.png`,
        data,
        proOnly: PRO_THEME_IDS.has(id),
        source: "github",
        syncedAt: new Date(),
      };

      await prisma.theme.upsert({ where: { id }, update: fields, create: { id, ...fields } });
      results.push(id);
    } catch (error) {
      console.error(`theme ${id} failed to sync:`, error.message);
    }
  }

  // Remove github themes no longer in the repo. Pro themes (source "internal")
  // are left untouched.
  await prisma.theme.deleteMany({
    where: { source: "github", id: { notIn: results.length ? results : ["__none__"] } },
  });

  return { synced: results };
}
