/**
 * The sales period, in whole days on the clinic's clock. Cameroon keeps
 * UTC+1 all year with no summer time, so a local date maps to fixed instants.
 */

export const TIME_ZONE = "Africa/Douala";
const OFFSET = "+01:00";

export const PRESETS = ["today", "7d", "30d", "custom"] as const;
export type Preset = (typeof PRESETS)[number];
export type Bucket = "hour" | "day" | "week";

/** The database accepts at most 367 days (from and to both counted). */
export const MAX_DAYS = 367;
/** Up to this many days the chart has a bar per day; beyond, per week. */
const DAILY_UP_TO = 62;

export type SalesRange = {
  preset: Preset;
  /** First local date, `YYYY-MM-DD`. */
  from: string;
  /** Last local date, included. */
  to: string;
  days: number;
  bucket: Bucket;
};

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Today's date in Buea, whatever the server's clock is set to. */
export function clinicToday(now = new Date()) {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(now);
}

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function addDays(date: string, days: number) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

/** Days from `from` to `to`, both included. */
export function daysBetween(from: string, to: string) {
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
  return Math.round(ms / 86_400_000) + 1;
}

function bucketFor(days: number): Bucket {
  if (days === 1) return "hour";
  return days <= DAILY_UP_TO ? "day" : "week";
}

function make(preset: Preset, from: string, to: string): SalesRange {
  const days = daysBetween(from, to);
  return { preset, from, to, days, bucket: bucketFor(days) };
}

type Params = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

/**
 * Reads `range`, `from` and `to` from the address. Anything unreadable falls
 * back to the last 7 days. A custom range is put in order, kept out of the
 * future and cut to its latest 367 days.
 */
export function parseRange(params: Params, now = new Date()): SalesRange {
  const today = clinicToday(now);
  const preset = one(params.range);

  if (preset === "today") return make("today", today, today);
  if (preset === "30d") return make("30d", addDays(today, -29), today);

  if (preset === "custom") {
    let from = one(params.from);
    let to = one(params.to);
    if (isDate(from) && isDate(to)) {
      if (from > to) [from, to] = [to, from];
      if (to > today) to = today;
      if (from > today) from = today;
      if (daysBetween(from, to) > MAX_DAYS) from = addDays(to, -(MAX_DAYS - 1));
      return make("custom", from, to);
    }
  }

  return make("7d", addDays(today, -6), today);
}

/** The address of a period, for links and the export. */
export function rangeQuery(range: Pick<SalesRange, "preset" | "from" | "to">) {
  const params = new URLSearchParams({ range: range.preset });
  if (range.preset === "custom") {
    params.set("from", range.from);
    params.set("to", range.to);
  }
  return params.toString();
}

/** The first instant of a local date, and the first instant after `to`. */
export function rangeInstants(range: Pick<SalesRange, "from" | "to">) {
  return {
    start: new Date(`${range.from}T00:00:00${OFFSET}`).toISOString(),
    end: new Date(`${addDays(range.to, 1)}T00:00:00${OFFSET}`).toISOString(),
  };
}

/** An instant as `YYYY-MM-DD HH:mm` on the clinic's clock, for spreadsheets. */
export function clinicStamp(iso: string) {
  const shifted = new Date(Date.parse(iso) + 60 * 60 * 1000);
  return shifted.toISOString().slice(0, 16).replace("T", " ");
}
