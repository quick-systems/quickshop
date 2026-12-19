export { coverPreview, galleryScenes, nextIndex, sceneFor } from "@/lib/gallery";

export const PLAN_FILTERS = Object.freeze([
  { value: "all", label: "All" },
  { value: "free", label: "Free" },
  { value: "pro", label: "Premium" },
]);

export const THEME_SORTS = Object.freeze([
  { value: "featured", label: "Recommended" },
  { value: "name", label: "Name A to Z" },
  { value: "newest", label: "Newest version" },
]);

export const MAX_QUERY = 80;

const text = (value) => (typeof value === "string" ? value : "");

export function normaliseQuery(value) {
  return text(value).trim().toLowerCase().replace(/\s+/g, " ").slice(0, MAX_QUERY);
}

export function themeTags(theme) {
  const tags = theme?.data?.tags;
  return Array.isArray(tags) ? tags.filter((tag) => typeof tag === "string" && tag).slice(0, 8) : [];
}

export function themeSearchText(theme) {
  return [theme?.name, theme?.author, theme?.data?.author, theme?.data?.description, ...themeTags(theme)]
    .map(text)
    .join(" ")
    .toLowerCase();
}

export function inUseCounts(shops) {
  const counts = new Map();
  if (!Array.isArray(shops)) return counts;
  for (const shop of shops) {
    if (!shop || typeof shop.theme !== "string" || !shop.theme) continue;
    counts.set(shop.theme, (counts.get(shop.theme) ?? 0) + 1);
  }
  return counts;
}

export function tagCloud(themes, limit = 10) {
  const counts = new Map();
  for (const theme of Array.isArray(themes) ? themes : []) {
    for (const tag of new Set(themeTags(theme))) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([tag, count]) => ({ tag, count }));
}

export function filterThemes(themes, { query = "", plan = "all", tag = "", inUseOnly = false } = {}, inUse = new Map()) {
  const needle = normaliseQuery(query);
  const words = needle ? needle.split(" ") : [];
  return (Array.isArray(themes) ? themes : []).filter((theme) => {
    if (plan === "free" && theme.proOnly) return false;
    if (plan === "pro" && !theme.proOnly) return false;
    if (tag && !themeTags(theme).includes(tag)) return false;
    if (inUseOnly && !(inUse.get(theme.id) > 0)) return false;
    if (words.length) {
      const haystack = themeSearchText(theme);
      if (!words.every((word) => haystack.includes(word))) return false;
    }
    return true;
  });
}

function versionParts(theme) {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(text(theme?.data?.version));
  return match ? match.slice(1).map(Number) : [0, 0, 0];
}

export function sortThemes(themes, sort = "featured", inUse = new Map()) {
  const list = [...(Array.isArray(themes) ? themes : [])];
  const byName = (a, b) => text(a.name).localeCompare(text(b.name));
  if (sort === "name") return list.sort(byName);
  if (sort === "newest") {
    return list.sort((a, b) => {
      const left = versionParts(a);
      const right = versionParts(b);
      for (let i = 0; i < 3; i += 1) if (left[i] !== right[i]) return right[i] - left[i];
      return byName(a, b);
    });
  }
  const rank = (theme) => (inUse.get(theme.id) > 0 ? 0 : 1) * 4 + (theme.retired ? 2 : 0) + (theme.locked ? 1 : 0);
  return list.sort((a, b) => rank(a) - rank(b) || byName(a, b));
}

export function themeBadges(theme, inUseCount = 0) {
  if (!theme) return [];
  const badges = [theme.proOnly ? { key: "pro", label: "Premium", tone: "pro" } : { key: "free", label: "Free", tone: "free" }];
  if (inUseCount > 0) badges.push({ key: "in-use", label: inUseCount > 1 ? `In use on ${inUseCount} shops` : "In use", tone: "success" });
  if (theme.retired) badges.push({ key: "retired", label: "Retired", tone: "muted" });
  if (theme.locked) badges.push({ key: "locked", label: "Needs Pro", tone: "locked" });
  return badges;
}

export function installState(shop, theme) {
  if (!shop || !theme) return { action: "unavailable", label: "Unavailable", hint: null };
  if (shop.theme === theme.id) return { action: "installed", label: "Installed", hint: "This shop already uses this theme." };
  if (shop.owned === false) return { action: "owner-only", label: "Owner only", hint: "Only the shop owner can change the theme." };
  if (theme.retired) return { action: "unavailable", label: "Retired", hint: "Retired themes cannot be installed on another shop." };
  if (theme.locked) return { action: "needs-pro", label: "Needs Pro", hint: "Premium themes come with the Pro and Network plans on the shop owner account." };
  return { action: "install", label: "Install", hint: null };
}

export function sortShopsForInstall(shops, theme) {
  const order = { install: 0, installed: 1, "needs-pro": 2, unavailable: 3, "owner-only": 4 };
  return [...(Array.isArray(shops) ? shops : [])].sort(
    (a, b) => order[installState(a, theme).action] - order[installState(b, theme).action] || text(a.name).localeCompare(text(b.name))
  );
}
