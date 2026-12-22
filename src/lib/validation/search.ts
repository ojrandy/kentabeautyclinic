/**
 * Keeps letters, digits, spaces and the few marks names, phone numbers and
 * order numbers use. Everything else is dropped, so the term is safe inside
 * a PostgREST filter and has no wildcards of its own.
 */
export function searchTerm(raw: unknown) {
  if (typeof raw !== "string") return "";
  return raw
    .normalize("NFC")
    .replace(/[^\p{L}\p{N} +'.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}
