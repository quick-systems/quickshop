// CSV files for sellers to open in Excel, Numbers or Google Sheets. Fields follow RFC 4180 (comma separated,
// CRLF line ends, a field with a comma, quote or line break in double quotes, quotes doubled). Buyers type their
// own nicknames and product names, so a text cell that starts like a formula gets a leading apostrophe and a
// spreadsheet shows it as text instead of running it. The file starts with a UTF-8 byte order mark, without which
// Excel reads Polish letters as the wrong code page.

export const CSV_BOM = "﻿";
export const CSV_TYPE = "text/csv; charset=utf-8";

const FORMULA_START = /^[=+\-@\t\r]/;
const NEEDS_QUOTES = /[",\r\n]/;

/** One field. Text that a spreadsheet would read as a formula is prefixed with a single quote. */
export function csvCell(value) {
  if (value === null || value === undefined) return "";
  let text;
  // Checked by tag, not instanceof, so a Date from another realm (a test VM, a worker) still reads as a date.
  if (Object.prototype.toString.call(value) === "[object Date]") text = Number.isNaN(value.getTime()) ? "" : value.toISOString();
  else if (typeof value === "number") text = Number.isFinite(value) ? String(value) : "";
  else if (typeof value === "boolean") text = value ? "yes" : "no";
  else {
    text = String(value);
    // Only text is guarded: a number the code wrote, such as -5, is data and stays a number.
    if (FORMULA_START.test(text)) text = `'${text}`;
  }
  return NEEDS_QUOTES.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export const csvRow = (cells) => `${cells.map(csvCell).join(",")}\r\n`;

/** The whole file: byte order mark, header row, then one row per entry. */
export function csvDocument(header, rows) {
  let out = CSV_BOM + csvRow(header);
  for (const row of rows) out += csvRow(row);
  return out;
}

/** A file name safe in a Content-Disposition header: letters, digits, dot, dash and underscore only. */
export function safeFilename(name, extension = "csv") {
  const base = String(name ?? "")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 80);
  return `${base || "export"}.${extension}`;
}

/** A download response for a CSV or JSON body; no-store, since it holds store data. */
export function downloadResponse(body, { filename, type = CSV_TYPE, headers = {} } = {}) {
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store, private",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}
