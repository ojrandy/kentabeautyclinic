/**
 * Reads a phone number the way people write them and returns one standard
 * form (E.164, such as +237675527368), or null when it cannot be a number.
 *
 * Cameroon numbers have nine digits starting with 6 (mobile) or 2 (landline),
 * written with or without +237, 237 or 00237, and with any spaces, dots,
 * dashes or brackets. Other countries need their code: +33…, or 0033….
 */
export function normalisePhone(input: string): string | null {
  const trimmed = input.trim();
  if (!/^[+\d\s().\-/]+$/.test(trimmed)) return null;

  let digits = trimmed.replace(/[^\d+]/g, "");
  if (digits.lastIndexOf("+") > 0) return null;
  if (digits.startsWith("00")) digits = `+${digits.slice(2)}`;

  let international: string;
  if (digits.startsWith("+")) {
    international = digits.slice(1);
  } else if (/^237[26]\d{8}$/.test(digits)) {
    international = digits;
  } else if (/^[26]\d{8}$/.test(digits)) {
    international = `237${digits}`;
  } else {
    return null;
  }

  if (international.startsWith("237")) {
    return /^237[26]\d{8}$/.test(international) ? `+${international}` : null;
  }
  // Matches the orders table: a country code, then 8 to 15 digits in all.
  return /^[1-9]\d{7,14}$/.test(international) ? `+${international}` : null;
}

/**
 * An E.164 number written for reading: Cameroon numbers in threes after the
 * country code (+237 675 527 368); others as stored.
 */
export function formatPhone(e164: string): string {
  const cameroon = /^\+237(\d{3})(\d{3})(\d{3})$/.exec(e164);
  return cameroon ? `+237 ${cameroon.slice(1).join(" ")}` : e164;
}
