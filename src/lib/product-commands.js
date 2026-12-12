import { ZERO_DECIMAL } from "@/lib/currencies";

// Product.action holds one console command per line. Each order stores the
// commands as [{ type: "command", command }], one entry per command and per
// unit bought, which every plugin version already runs in order.
//
// {player} is filled in by the plugin on the game server. The other variables
// are filled in here when the order is recorded, so they work with every
// plugin version without a plugin update.
export const COMMAND_VARIABLES = Object.freeze([
  Object.freeze({ name: "player", label: "Buyer", description: "The buyer's Minecraft nickname", example: "Steve" }),
  Object.freeze({ name: "product", label: "Product", description: "The name of this product", example: "VIP rank" }),
  Object.freeze({ name: "price", label: "Price", description: "Price of one unit in your store, before promo codes", example: "9.99" }),
  Object.freeze({ name: "currency", label: "Currency", description: "Your shop's currency code", example: "USD" }),
  Object.freeze({ name: "shop", label: "Shop", description: "Your shop's name", example: "My Server Store" }),
  Object.freeze({ name: "order_id", label: "Order ID", description: "The order's ID, handy for logs and support", example: "order_3f9c2a1b7d4e6f80" }),
]);

export const VARIABLE_NAMES = Object.freeze(COMMAND_VARIABLES.map((variable) => variable.name));

const SERVER_VARIABLE = /\{(product|price|currency|shop|order_id)\}/g;
const TOKEN = /\{\{player\}\}|%player%|\{([A-Za-z_][A-Za-z0-9_]{0,31})\}/g;
const LINE_BREAK = /\r\n|\r|\n/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const CONTROL_RUN = /[\u0000-\u001f\u007f]+/g;

/** One command as the console runs it: trimmed, without the slash a player would type. */
export function normaliseCommand(line) {
  let command = String(line ?? "").trim();
  if (command.startsWith("/")) command = command.slice(1).trimStart();
  return command;
}

/** The commands stored in Product.action, in order. Blank lines are skipped. */
export function splitCommands(action) {
  if (typeof action !== "string" || !action) return [];
  return action.split(LINE_BREAK).map(normaliseCommand).filter(Boolean);
}

/** Rows for the editor: the stored commands as written, at least one row. */
export function commandRows(action) {
  if (typeof action !== "string" || !action.trim()) return [""];
  const rows = action.split(LINE_BREAK).map((line) => line.trim()).filter(Boolean);
  return rows.length ? rows : [""];
}

export function joinCommands(rows) {
  return (Array.isArray(rows) ? rows : []).map(normaliseCommand).filter(Boolean).join("\n");
}

/** The price as a plain number, the way a console command expects it. */
export function commandPrice(price, currency) {
  const amount = Number(price);
  if (!Number.isFinite(amount)) return "0";
  return amount.toFixed(ZERO_DECIMAL.has(String(currency ?? "").toUpperCase()) ? 0 : 2);
}

function plain(value) {
  return String(value ?? "").replace(CONTROL_RUN, " ").trim();
}

/** Fills in the server side variables. {player} is left for the plugin. */
export function renderCommand(template, values = {}) {
  return String(template ?? "").replace(SERVER_VARIABLE, (match, name) => {
    const value = values[name];
    return value === undefined || value === null ? match : plain(value);
  });
}

/**
 * The actions of an order: every command of every product, repeated once per
 * unit bought, with the server side variables filled in.
 *
 * lines: [{ product: { name, price, action }, qty }]
 */
export function orderActions(lines, options) {
  return orderActionLines(lines, options).flatMap((line) => line.actions);
}

/** The same actions grouped by order line: [{ product, actions }], lines without commands left out. */
export function orderActionLines(lines, { shop = "", currency = "", orderId = "" } = {}) {
  const out = [];
  for (const line of Array.isArray(lines) ? lines : []) {
    const product = line?.product;
    const commands = splitCommands(product?.action);
    if (!commands.length) continue;
    const qty = Math.max(1, Math.ceil(Number(line.qty) || 1));
    const values = {
      product: product.name,
      price: commandPrice(product.price, currency),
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

/**
 * Splits a command into text and variable tokens for highlighting. A token
 * that looks like a variable but is not one is marked unknown: it is sent to
 * the server exactly as written.
 */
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

/** The command as the console would run it, with example values in place of variables. */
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

/** Problems with one command row, for the editor. Blocking ones come back as error. */
export function commandIssues(line) {
  const text = String(line ?? "");
  const trimmed = text.trim();
  if (!trimmed) return {};
  if (CONTROL.test(trimmed)) return { error: "Remove tabs and other special characters" };
  if (trimmed.startsWith("/")) return { error: "Leave out the leading /, the console runs commands without it", fix: normaliseCommand(trimmed) };
  const unknown = [...new Set(commandTokens(trimmed).filter((part) => part.variable && !part.known).map((part) => part.text))];
  if (unknown.length) {
    return { warning: `${unknown.join(", ")} ${unknown.length === 1 ? "is not a variable and is" : "are not variables and are"} sent as written` };
  }
  return {};
}

/** Example values for the editor preview. */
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

// Starting points the seller can insert and edit. `select` is the part most
// sellers change, selected right after inserting so typing replaces it.
export const COMMAND_PRESETS = Object.freeze([
  { id: "lp-rank", group: "Ranks and permissions", label: "Rank", plugin: "LuckPerms", command: "lp user {player} parent add vip", select: "vip" },
  { id: "lp-temp-rank", group: "Ranks and permissions", label: "Rank for 30 days", plugin: "LuckPerms", command: "lp user {player} parent addtemp vip 30d", select: "vip" },
  { id: "lp-permission", group: "Ranks and permissions", label: "Permission", plugin: "LuckPerms", command: "lp user {player} permission set essentials.fly true", select: "essentials.fly" },
  { id: "give-item", group: "Items and rewards", label: "Give an item", plugin: "Vanilla", command: "give {player} diamond 64", select: "diamond 64" },
  { id: "crate-key", group: "Items and rewards", label: "Crate key", plugin: "ExcellentCrates", command: "crate key give {player} vote 1", select: "vote" },
  { id: "money", group: "Items and rewards", label: "Money", plugin: "EssentialsX", command: "eco give {player} 1000", select: "1000" },
  { id: "kit", group: "Items and rewards", label: "Kit", plugin: "EssentialsX", command: "kit vip {player}", select: "vip" },
  { id: "broadcast", group: "Messages", label: "Broadcast the purchase", plugin: "EssentialsX", command: "broadcast &a{player} &7just bought &a{product}&7. Thank you!", select: "" },
  { id: "title", group: "Messages", label: "Thank you title", plugin: "Vanilla", command: 'title {player} title {"text":"Thank you!","color":"gold"}', select: "Thank you!" },
].map((preset) => Object.freeze(preset)));
