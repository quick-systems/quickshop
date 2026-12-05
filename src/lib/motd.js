import { MOTD_TONES } from "@/lib/theme-contract";

export { MOTD_TONES };

export const MOTD_LIMITS = {
  title: 80,
  body: 1000,
  notice: 200,
  highlight: 160,
  links: 5,
  linkLabel: 40,
  url: 300,
  inlineLabel: 80,
  bytes: 32 * 1024,
};

const INVISIBLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u061c\u200b\u200e\u200f\u202a-\u202e\u2028\u2029\u2060-\u2064\u2066-\u2069\ufeff\ufff9-\ufffb]/g;
const URL_FORBIDDEN = /[\s\u0000-\u001f\u007f-\u009f\\<>"`]/;
const INLINE_LINK = /^\[([^[\]\n]{1,80})\]\(([^()\s]{1,300})\)/;
const INLINE_LINKS = /\[([^[\]\n]{1,80})\]\(([^()\s]{1,300})\)/g;
const OTHER_SCHEME = /\]\(\s*(?!https:\/\/)[a-z][a-z0-9+.-]{0,30}:/i;

const TEXT_FIELDS = [
  { key: "title", label: "Title", limit: MOTD_LIMITS.title, multiline: false },
  { key: "body", label: "Message", limit: MOTD_LIMITS.body, multiline: true },
  { key: "notice", label: "Notice", limit: MOTD_LIMITS.notice, multiline: true },
];

export function cleanMotdText(value, multiline = false) {
  let text = String(value ?? "").normalize("NFC").replace(/\r\n?/g, "\n").replace(/\t/g, " ").replace(INVISIBLE, "");
  text = multiline ? text.replace(/ +\n/g, "\n").replace(/\n{3,}/g, "\n\n") : text.replace(/\n+/g, " ");
  return text.trim();
}

export function safeMotdUrl(value) {
  if (typeof value !== "string") return null;
  const raw = value.trim();
  if (!raw || raw.length > MOTD_LIMITS.url || URL_FORBIDDEN.test(raw)) return null;
  if (!/^https:\/\/[^/?#]/i.test(raw)) return null;
  const authority = raw.slice(8).split(/[/?#]/)[0];
  if (authority.includes("@")) return null;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || !url.hostname) return null;
  return url.href.length <= MOTD_LIMITS.url ? url.href : null;
}

function inlineLinkError(text, label) {
  if (OTHER_SCHEME.test(text)) return `Links in the ${label.toLowerCase()} must start with https://`;
  for (const match of text.matchAll(INLINE_LINKS)) {
    if (!safeMotdUrl(match[2])) return `Links in the ${label.toLowerCase()} must be https URLs without a username or password`;
  }
  return null;
}

const invalid = (error) => ({ ok: false, error });

export function validateMotd(input, { now = new Date() } = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return invalid("The MOTD must be an object");

  const enabled = input.enabled ?? false;
  if (typeof enabled !== "boolean") return invalid("enabled must be true or false");

  const motd = { enabled };
  for (const field of TEXT_FIELDS) {
    const value = input[field.key] ?? "";
    if (typeof value !== "string") return invalid(`${field.label} must be text`);
    if (value.length > field.limit * 4) return invalid(`${field.label} can be at most ${field.limit} characters`);
    const text = cleanMotdText(value, field.multiline);
    if (text.length > field.limit) return invalid(`${field.label} can be at most ${field.limit} characters`);
    if (field.multiline) {
      const linkError = inlineLinkError(text, field.label);
      if (linkError) return invalid(linkError);
    }
    motd[field.key] = text;
  }

  const highlight = input.highlight ?? {};
  if (typeof highlight !== "object" || Array.isArray(highlight)) return invalid("Highlight must be an object");
  const highlightText = highlight.text ?? "";
  if (typeof highlightText !== "string") return invalid("Highlight must be text");
  if (highlightText.length > MOTD_LIMITS.highlight * 4) return invalid(`Highlight can be at most ${MOTD_LIMITS.highlight} characters`);
  const cleanHighlight = cleanMotdText(highlightText);
  if (cleanHighlight.length > MOTD_LIMITS.highlight) return invalid(`Highlight can be at most ${MOTD_LIMITS.highlight} characters`);
  const tone = highlight.tone ?? "info";
  if (!MOTD_TONES.includes(tone)) return invalid(`Highlight tone must be one of ${MOTD_TONES.join(", ")}`);
  motd.highlight = { text: cleanHighlight, tone };

  const links = input.links ?? [];
  if (!Array.isArray(links)) return invalid("Links must be a list");
  if (links.length > MOTD_LIMITS.links * 4) return invalid(`Add at most ${MOTD_LIMITS.links} links`);
  motd.links = [];
  for (const [index, link] of links.entries()) {
    if (!link || typeof link !== "object" || Array.isArray(link)) return invalid(`Link ${index + 1} must have a label and a URL`);
    if ((link.label !== undefined && typeof link.label !== "string") || (link.url !== undefined && typeof link.url !== "string")) {
      return invalid(`Link ${index + 1} must have a label and a URL`);
    }
    if ((link.label?.length ?? 0) > MOTD_LIMITS.linkLabel * 4 || (link.url?.length ?? 0) > MOTD_LIMITS.url * 4) {
      return invalid(`Link ${index + 1} is too long`);
    }
    const label = cleanMotdText(link.label);
    const rawUrl = (link.url ?? "").trim();
    if (!label && !rawUrl) continue;
    if (!label) return invalid(`Link ${index + 1} needs a label`);
    if (label.length > MOTD_LIMITS.linkLabel) return invalid(`Link labels can be at most ${MOTD_LIMITS.linkLabel} characters`);
    const url = safeMotdUrl(rawUrl);
    if (!url) return invalid(`Link ${index + 1} must be an https URL without a username or password, at most ${MOTD_LIMITS.url} characters`);
    motd.links.push({ label, url });
  }
  if (motd.links.length > MOTD_LIMITS.links) return invalid(`Add at most ${MOTD_LIMITS.links} links`);

  motd.updatedAt = now.toISOString();
  return { ok: true, motd };
}

export function readMotd(stored) {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return null;
  const result = validateMotd(stored);
  if (!result.ok) return null;
  const updatedAt = typeof stored.updatedAt === "string" && !Number.isNaN(Date.parse(stored.updatedAt)) ? stored.updatedAt : null;
  return { ...result.motd, updatedAt };
}

export function hasMotdContent(motd) {
  if (!motd || motd.enabled !== true) return false;
  const filled = (value) => typeof value === "string" && value.trim() !== "";
  return filled(motd.title) || filled(motd.body) || filled(motd.notice) || filled(motd.highlight?.text) || (Array.isArray(motd.links) && motd.links.length > 0);
}

export function publicMotd(stored) {
  const motd = readMotd(stored);
  return hasMotdContent(motd) ? motd : null;
}

function pushText(list, value) {
  if (!value) return;
  const last = list[list.length - 1];
  if (last?.type === "text") last.value += value;
  else list.push({ type: "text", value });
}

function pushNode(list, node) {
  if (node.type === "text") pushText(list, node.value);
  else list.push(node);
}

const MARKERS = { strong: "**", em: "*" };

export function parseMotdMarkup(input) {
  const text = typeof input === "string" ? input.replace(/\r\n?/g, "\n").replace(INVISIBLE, "") : "";
  const root = { type: "root", children: [] };
  const stack = [root];
  let buffer = "";

  const top = () => stack[stack.length - 1];
  const isOpen = (type) => stack.some((frame) => frame.type === type);
  const flush = () => {
    pushText(top().children, buffer);
    buffer = "";
  };
  const open = (type) => {
    flush();
    stack.push({ type, children: [] });
  };
  const close = () => {
    flush();
    const frame = stack.pop();
    if (frame.children.length) top().children.push({ type: frame.type, children: frame.children });
    else pushText(top().children, MARKERS[frame.type].repeat(2));
  };
  const unwind = () => {
    flush();
    const frame = stack.pop();
    const parent = top().children;
    pushText(parent, MARKERS[frame.type]);
    for (const child of frame.children) pushNode(parent, child);
  };

  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === "\n") {
      flush();
      top().children.push({ type: "br" });
      i++;
      continue;
    }
    if (ch === "[") {
      const match = INLINE_LINK.exec(text.slice(i, i + 400));
      if (match) {
        const href = safeMotdUrl(match[2]);
        const label = match[1].trim();
        if (href && label) {
          flush();
          top().children.push({ type: "link", href, label });
        } else {
          buffer += match[0];
        }
        i += match[0].length;
        continue;
      }
    }
    if (ch === "*") {
      const start = i;
      while (text[i] === "*") i++;
      let run = i - start;
      const canClose = start > 0 && !/\s/.test(text[start - 1]);
      const canOpen = i < text.length && !/\s/.test(text[i]);
      while (run > 0) {
        const current = top().type;
        if (current === "em" && canClose) {
          close();
          run -= 1;
        } else if (current === "strong" && run >= 2 && canClose) {
          close();
          run -= 2;
        } else if (canOpen && run >= 2 && !isOpen("strong")) {
          open("strong");
          run -= 2;
        } else if (canOpen && !isOpen("em")) {
          open("em");
          run -= 1;
        } else if (canClose && isOpen("em")) {
          while (top().type !== "em") unwind();
          close();
          run -= 1;
        } else if (canClose && run >= 2 && isOpen("strong")) {
          while (top().type !== "strong") unwind();
          close();
          run -= 2;
        } else {
          buffer += "*";
          run -= 1;
        }
      }
      continue;
    }
    buffer += ch;
    i++;
  }
  flush();
  while (stack.length > 1) unwind();
  return root.children;
}
