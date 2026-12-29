// Popup texts are plain text plus <b>…</b> around names. They are split into parts that React renders as text, so
// a name that was not escaped by the caller can never become markup.
const ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };

const decode = (text) => text.replace(/&(?:amp|lt|gt|quot|#39);/g, (entity) => ENTITIES[entity]);

/** A popup text as [{ text, bold }], with the entities escapeHtml writes turned back into characters. */
export function popupParts(value) {
  return String(value ?? "")
    .split(/<b>([\s\S]*?)<\/b>/)
    .map((text, index) => ({ text: decode(text), bold: index % 2 === 1 }))
    .filter((part) => part.text);
}
