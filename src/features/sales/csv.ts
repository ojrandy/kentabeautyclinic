export type CsvValue = string | number | null;

// A spreadsheet runs a cell that starts with one of these as a formula, so a
// customer named "=HYPERLINK(...)" could act when staff open the export.
const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * One cell. Text is always quoted, and text that a spreadsheet would read as a
 * formula, even after leading spaces, gets a leading apostrophe so it shows as
 * typed. Numbers are written bare: only whole amounts and counts are passed.
 */
export function csvCell(value: CsvValue): string {
  if (value === null) return "";
  if (typeof value === "number") {
    if (!Number.isFinite(value))
      throw new RangeError("CSV numbers must be finite");
    return String(value);
  }
  const text = FORMULA_START.test(value.trimStart()) ? `'${value}` : value;
  return `"${text.replace(/"/g, '""')}"`;
}

/**
 * A whole file. The byte order mark makes Excel read accents as UTF-8; lines
 * end in CRLF as RFC 4180 asks.
 */
export function toCsv(rows: readonly (readonly CsvValue[])[]): string {
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(",")).join("\r\n")}\r\n`;
}
