import { keyToParts, type DateKey } from "@/lib/calculations/dates";

/** Formatting helpers. Date keys are formatted as calendar dates (no time-zone shift). */

function keyAsUtcDate(key: DateKey): Date {
  const { y, m, d } = keyToParts(key);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

export function formatDateKey(key: DateKey, opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" }): string {
  return new Intl.DateTimeFormat("en-GB", { ...opts, timeZone: "UTC" }).format(keyAsUtcDate(key));
}

export const fmt = {
  long: (k: DateKey) => formatDateKey(k, { weekday: "long", day: "numeric", month: "long" }),
  full: (k: DateKey) => formatDateKey(k, { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
  short: (k: DateKey) => formatDateKey(k, { day: "numeric", month: "short" }),
  shortYear: (k: DateKey) => formatDateKey(k, { day: "numeric", month: "short", year: "numeric" }),
  weekdayShort: (k: DateKey) => formatDateKey(k, { weekday: "short" }),
  weekdayNarrow: (k: DateKey) => formatDateKey(k, { weekday: "narrow" }),
  dayNum: (k: DateKey) => String(keyToParts(k).d),
  monthYear: (k: DateKey) => formatDateKey(k, { month: "long", year: "numeric" }),
  monthShort: (k: DateKey) => formatDateKey(k, { month: "short" }),
  month: (k: DateKey) => formatDateKey(k, { month: "long" }),
};

/** "09:30" → "9:30am" */
export function formatTime(time: string | null | undefined): string {
  if (!time) return "";
  const [hRaw, mRaw] = time.split(":");
  const h = Number(hRaw);
  const m = Number(mRaw);
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12}${suffix}` : `${h12}:${String(m).padStart(2, "0")}${suffix}`;
}

export function formatInstant(iso: string, timeZone: string, opts: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-GB", { ...opts, timeZone }).format(new Date(iso));
}

export function relativeTime(iso: string, now = Date.now()): string {
  const diff = Math.round((new Date(iso).getTime() - now) / 1000);
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (abs < 60) return rtf.format(diff, "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  return rtf.format(Math.round(diff / 86400), "day");
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

export const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const WEEKDAY_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const WEEKDAY_LETTER = ["S", "M", "T", "W", "T", "F", "S"];

export function orderedWeekdays(weekStart: 0 | 1): number[] {
  return weekStart === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
}
