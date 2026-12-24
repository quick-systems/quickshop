// What the CSS checker (theme-css.js) answers, in the dashboard's language. The checker writes plain English, as the
// API sends it, and the dictionaries hold each of its texts with {placeholders}, which t.api matches. A problem in a
// selector list names the part it is in: that end is taken off, so the problem before it is found too.
const PART = /^(.+) \(in "(.*)"\)$/s;

export function cssMessage(t, message) {
  const part = PART.exec(String(message ?? ""));
  return part ? t('{problem} (in "{selector}")', { problem: t.api(part[1]), selector: part[2] }) : t.api(message);
}
