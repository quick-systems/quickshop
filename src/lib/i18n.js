import { createElement, Fragment } from "react";

import { formatMoney, ZERO_DECIMAL } from "@/lib/currencies";
import { HOME_LANG_COOKIE, HOME_LANG_MAX_AGE, PANEL_LANG_LABELS, PANEL_LANGS, panelLang, pickHomeLang } from "@/lib/home-lang";
import { htmlLang, localeInfo } from "@/lib/locales";

export { msg } from "@/lib/msg";

// The dashboard speaks the homepage's 19 languages and follows its choice: the qs_lang cookie, then the visitor's
// country, then the browser.
export const LANGS = PANEL_LANGS;
export const LANG_COOKIE = HOME_LANG_COOKIE;
export const LANG_COOKIE_MAX_AGE = HOME_LANG_MAX_AGE;
export const LANG_LABELS = PANEL_LANG_LABELS;

export function normaliseLang(value) {
  return PANEL_LANGS.includes(value) ? value : null;
}

export function pickLang(input) {
  return panelLang(pickHomeLang(input));
}

/** The Intl locale of a language. English, and any code the site does not speak, takes the English variant asked for. */
export function intlLocale(lang, english = "en-GB") {
  const tag = htmlLang(lang);
  return tag === "en" ? english : tag;
}

const PLACEHOLDER = /\{(\w+)\}/g;
// "context::Text" keeps two meanings of one English word apart; only the text after :: is shown.
const CONTEXT = /^[a-z][\w-]*::/;

const shown = (text) => String(text).replace(CONTEXT, "");

function fill(text, vars) {
  if (!vars) return text;
  const rich = Object.values(vars).some((value) => value !== null && typeof value === "object");
  if (!rich) return text.replace(PLACEHOLDER, (match, name) => (vars[name] ?? match).toString());
  const parts = [];
  let last = 0;
  for (const match of text.matchAll(PLACEHOLDER)) {
    if (match.index > last) parts.push(text.slice(last, match.index));
    const value = vars[match[1]];
    parts.push(value === undefined || value === null ? match[0] : value);
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return createElement(Fragment, null, ...parts);
}

const pluralRules = new Map();
function pluralForm(lang, count) {
  if (!pluralRules.has(lang)) pluralRules.set(lang, new Intl.PluralRules(intlLocale(lang)));
  return pluralRules.get(lang).select(Number(count));
}

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const MIN_PATTERN_TEXT = 10;

function compilePatterns(messages) {
  return Object.entries(messages ?? {})
    // A key whose fixed text is short ("{date} at {time}", "Delete {code}") would also match unrelated API
    // messages and half-translate them, so only keys with enough fixed text to be specific become patterns.
    .filter(([key, value]) => key.includes("{") && typeof value === "string" && key.replace(PLACEHOLDER, "").trim().length >= MIN_PATTERN_TEXT)
    .map(([key, value]) => {
      const names = [...key.matchAll(PLACEHOLDER)].map((match) => match[1]);
      const source = key
        .split(PLACEHOLDER)
        .map((part, index) => (index % 2 ? "(.+?)" : escapeRegExp(part)))
        .join("");
      return { regex: new RegExp(`^${source}$`, "s"), names, value };
    })
    .sort((a, b) => b.regex.source.length - a.regex.source.length);
}

const formatters = new Map();
function cached(kind, locale, options, build) {
  const key = `${kind}|${locale}|${JSON.stringify(options ?? {})}`;
  if (!formatters.has(key)) formatters.set(key, build());
  return formatters.get(key);
}

function moneyIn(lang, amount, code = "PLN") {
  if (lang === "en") return formatMoney(amount, code);
  const currency = String(code || "PLN").toUpperCase();
  const digits = ZERO_DECIMAL.has(currency) ? 0 : 2;
  const locale = intlLocale(lang);
  try {
    const format = cached("money", locale, { currency }, () => new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits }));
    return format.format(Number(amount) || 0);
  } catch {
    return formatMoney(amount, code);
  }
}

/** A currency's name in a language: English from the currency list, the others from Intl's own names. */
export function currencyName(lang, currency) {
  if (panelLang(lang) === "en") return currency.label;
  const locale = intlLocale(lang);
  try {
    const name = cached("currency", locale, null, () => new Intl.DisplayNames([locale], { type: "currency" })).of(currency.code);
    return name ? name[0].toLocaleUpperCase(locale) + name.slice(1) : currency.label;
  } catch {
    return currency.label;
  }
}

const warned = new Set();
function warnMissing(lang, key) {
  const id = `${lang}|${key}`;
  if (typeof process === "undefined" || process.env?.NODE_ENV === "production" || warned.has(id)) return;
  warned.add(id);
  console.warn(`missing ${localeInfo(lang).english} text: ${JSON.stringify(key)}`);
}

/**
 * The dashboard's t(). English needs no messages: the key is the English text. Every other language reads `messages`
 * and falls back to the English text where one is missing. t.n picks a plural form, t.api translates a message the
 * API sent.
 */
export function createT(lang = "en", messages = null) {
  const code = panelLang(lang);
  const words = code === "en" ? null : messages ?? {};
  let patterns = null;

  function t(text, vars) {
    if (!words) return fill(shown(text), vars);
    const entry = words[text];
    if (typeof entry !== "string") warnMissing(code, text);
    return fill(typeof entry === "string" ? entry : shown(text), vars);
  }

  t.lang = code;

  t.n = (count, one, other, vars) => {
    const all = { count, ...vars };
    if (!words) return fill(shown(Number(count) === 1 ? one : other), all);
    const entry = words[one];
    if (!entry || typeof entry !== "object") {
      warnMissing(code, one);
      return fill(shown(Number(count) === 1 ? one : other), all);
    }
    return fill(entry[pluralForm(code, count)] ?? entry.other ?? entry.many, all);
  };

  // An error or notice from the API: its exact text, then a pattern with {placeholders}, else the English text.
  t.api = (message, fallback) => {
    const text = typeof message === "string" && message.trim() ? message : null;
    if (!text) return fallback ? t(fallback) : "";
    if (!words) return text;
    if (typeof words[text] === "string") return words[text];
    patterns ??= compilePatterns(words);
    for (const pattern of patterns) {
      const match = text.match(pattern.regex);
      if (!match) continue;
      const vars = Object.fromEntries(
        pattern.names.map((name, index) => {
          const value = match[index + 1];
          return [name, typeof words[value] === "string" ? words[value] : value];
        }),
      );
      return fill(pattern.value, vars);
    }
    warnMissing(code, text);
    return text;
  };

  t.money = (amount, currency) => moneyIn(code, amount, currency);

  t.number = (value, options, english = "en-GB") => {
    const locale = intlLocale(code, english);
    return cached("number", locale, options, () => new Intl.NumberFormat(locale, options)).format(Number(value) || 0);
  };

  t.percent = (value) => {
    const number = Number(value);
    if (!Number.isFinite(number)) return "";
    const rounded = Number(number.toFixed(2));
    if (code === "en") return `${rounded}%`;
    // Each language writes percentages its own way: "2,5%" in Polish, "2,5 %" in German, "%2,5" in Turkish.
    const locale = intlLocale(code);
    const options = { style: "percent", maximumFractionDigits: 2 };
    return cached("number", locale, options, () => new Intl.NumberFormat(locale, options)).format(rounded / 100);
  };

  t.date = (value, options, english = "en-GB") => {
    const locale = intlLocale(code, english);
    return cached("date", locale, options, () => new Intl.DateTimeFormat(locale, options)).format(new Date(value));
  };

  t.relative = (date, now = Date.now()) => {
    const seconds = Math.round((new Date(date).getTime() - now) / 1000);
    const abs = Math.abs(seconds);
    if (abs < 60) return t("just now");
    const locale = intlLocale(code, "en");
    const format = cached("relative", locale, null, () => new Intl.RelativeTimeFormat(locale, { numeric: "auto" }));
    if (abs < 3600) return format.format(Math.round(seconds / 60), "minute");
    if (abs < 86400) return format.format(Math.round(seconds / 3600), "hour");
    if (abs < 86400 * 30) return format.format(Math.round(seconds / 86400), "day");
    return t.date(date, { dateStyle: "medium", timeZone: "UTC" });
  };

  return t;
}

export const englishT = createT("en");
