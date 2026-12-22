import { ZERO_DECIMAL } from "@/lib/currencies";
import { msg } from "@/lib/msg";

export const COMMAND_VARIABLES = Object.freeze([
  Object.freeze({ name: "player", label: "Buyer", description: msg("The buyer's Minecraft nickname"), example: "Steve" }),
  Object.freeze({ name: "product", label: "Product", description: msg("The name of this product"), example: "VIP rank" }),
  Object.freeze({ name: "price", label: "Price", description: msg("Price of one unit in your store, before promo codes"), example: "9.99" }),
  Object.freeze({ name: "currency", label: "Currency", description: msg("Your shop's currency code"), example: "USD" }),
  Object.freeze({ name: "shop", label: "Shop", description: msg("Your shop's name"), example: "My Server Store" }),
  Object.freeze({ name: "order_id", label: "Order ID", description: msg("The order's ID, handy for logs and support"), example: "order_3f9c2a1b7d4e6f80" }),
]);

export const VARIABLE_NAMES = Object.freeze(COMMAND_VARIABLES.map((variable) => variable.name));

// {player} is filled in by the plugin; the rest here, so older plugins need no update.
const SERVER_VARIABLE = /\{(product|price|currency|shop|order_id)\}/g;
const TOKEN = /\{\{player\}\}|%player%|\{([A-Za-z_][A-Za-z0-9_]{0,31})\}/g;
const LINE_BREAK = /\r\n|\r|\n/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const CONTROL_RUN = /[\u0000-\u001f\u007f]+/g;

export function normaliseCommand(line) {
  let command = String(line ?? "").trim();
  if (command.startsWith("/")) command = command.slice(1).trimStart();
  return command;
}

export function splitCommands(action) {
  if (typeof action !== "string" || !action) return [];
  return action.split(LINE_BREAK).map(normaliseCommand).filter(Boolean);
}

export function commandRows(action) {
  if (typeof action !== "string" || !action.trim()) return [""];
  const rows = action.split(LINE_BREAK).map((line) => line.trim()).filter(Boolean);
  return rows.length ? rows : [""];
}

export function joinCommands(rows) {
  return (Array.isArray(rows) ? rows : []).map(normaliseCommand).filter(Boolean).join("\n");
}

export function commandPrice(price, currency) {
  const amount = Number(price);
  if (!Number.isFinite(amount)) return "0";
  return amount.toFixed(ZERO_DECIMAL.has(String(currency ?? "").toUpperCase()) ? 0 : 2);
}

function plain(value) {
  return String(value ?? "").replace(CONTROL_RUN, " ").trim();
}

export function renderCommand(template, values = {}) {
  return String(template ?? "").replace(SERVER_VARIABLE, (match, name) => {
    const value = values[name];
    return value === undefined || value === null ? match : plain(value);
  });
}

export function orderActions(lines, options) {
  return orderActionLines(lines, options).flatMap((line) => line.actions);
}

// A line is { product, qty } and may carry its own commands (a variant's), name ("Rank · 30 days") and unit
// price, which replace the product's for that line. Bundle parts come as their own lines, so each part runs
// with its own name and price and is routed to its own server.
export function orderActionLines(lines, { shop = "", currency = "", orderId = "" } = {}) {
  const out = [];
  for (const line of Array.isArray(lines) ? lines : []) {
    const product = line?.product;
    const commands = splitCommands(typeof line?.commands === "string" ? line.commands : product?.action);
    if (!commands.length) continue;
    const qty = Math.max(1, Math.ceil(Number(line.qty) || 1));
    const values = {
      product: typeof line.name === "string" && line.name ? line.name : product.name,
      price: commandPrice(line.price ?? product.price, currency),
      currency: String(currency ?? "").toUpperCase(),
      shop,
      order_id: orderId,
    };
    const rendered = commands.map((command) => renderCommand(command, values));
    const actions = [];
    for (let unit = 0; unit < qty; unit++) {
      for (const command of rendered) actions.push({ type: "command", command });
    }
    out.push({ product, actions });
  }
  return out;
}

export function commandTokens(text) {
  const source = String(text ?? "");
  const parts = [];
  let last = 0;
  for (const match of source.matchAll(TOKEN)) {
    if (match.index > last) parts.push({ text: source.slice(last, match.index) });
    const name = match[1] ?? "player";
    parts.push({ text: match[0], variable: name, known: VARIABLE_NAMES.includes(name) });
    last = match.index + match[0].length;
  }
  if (last < source.length) parts.push({ text: source.slice(last) });
  return parts;
}

export function previewParts(text, examples = {}) {
  return commandTokens(normaliseCommand(text)).map((part) => {
    if (!part.variable || !part.known) return { text: part.text };
    const value = examples[part.variable];
    return { text: value === undefined || value === null || value === "" ? part.text : plain(value), variable: part.variable };
  });
}

export function previewCommand(text, examples = {}) {
  return previewParts(text, examples).map((part) => part.text).join("");
}

export function commandIssues(line) {
  const text = String(line ?? "");
  const trimmed = text.trim();
  if (!trimmed) return {};
  if (CONTROL.test(trimmed)) return { error: msg("Remove tabs and other special characters") };
  if (trimmed.startsWith("/")) return { error: msg("Leave out the leading /, the console runs commands without it"), fix: normaliseCommand(trimmed) };
  const unknown = [...new Set(commandTokens(trimmed).filter((part) => part.variable && !part.known).map((part) => part.text))];
  if (unknown.length) {
    return { warning: `${unknown.join(", ")} ${unknown.length === 1 ? "is not a variable and is" : "are not variables and are"} sent as written` };
  }
  return {};
}

export function exampleValues({ product, price, currency, shop } = {}) {
  const base = Object.fromEntries(COMMAND_VARIABLES.map((variable) => [variable.name, variable.example]));
  const name = plain(product);
  const shopName = plain(shop);
  const amount = Number(price);
  return {
    ...base,
    ...(name ? { product: name } : {}),
    ...(shopName ? { shop: shopName } : {}),
    ...(currency ? { currency: String(currency).toUpperCase() } : {}),
    ...(Number.isFinite(amount) && amount > 0 ? { price: commandPrice(amount, currency) } : {}),
  };
}

export const COMMAND_PRESETS = Object.freeze([
  { id: "lp-rank", group: msg("Ranks and permissions"), label: msg("Rank"), plugin: "LuckPerms", command: "lp user {player} parent add vip", select: "vip" },
  { id: "lp-temp-rank", group: msg("Ranks and permissions"), label: msg("Rank for 30 days"), plugin: "LuckPerms", command: "lp user {player} parent addtemp vip 30d", select: "vip" },
  { id: "lp-permission", group: msg("Ranks and permissions"), label: msg("Permission"), plugin: "LuckPerms", command: "lp user {player} permission set essentials.fly true", select: "essentials.fly" },
  { id: "give-item", group: msg("Items and rewards"), label: msg("Give an item"), plugin: "Vanilla", command: "give {player} diamond 64", select: "diamond 64" },
  { id: "crate-key", group: msg("Items and rewards"), label: msg("Crate key"), plugin: "ExcellentCrates", command: "crate key give {player} vote 1", select: "vote" },
  { id: "money", group: msg("Items and rewards"), label: msg("Money"), plugin: "EssentialsX", command: "eco give {player} 1000", select: "1000" },
  { id: "kit", group: msg("Items and rewards"), label: msg("Kit"), plugin: "EssentialsX", command: "kit vip {player}", select: "vip" },
  { id: "broadcast", group: msg("Messages"), label: msg("Broadcast the purchase"), plugin: "EssentialsX", command: "broadcast &a{player} &7just bought &a{product}&7. Thank you!", select: "" },
  { id: "title", group: msg("Messages"), label: msg("Thank you title"), plugin: "Vanilla", command: 'title {player} title {"text":"Thank you!","color":"gold"}', select: "Thank you!" },
].map((preset) => Object.freeze(preset)));
