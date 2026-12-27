/**
 * Date-key helpers. A "date key" is a local calendar date string `YYYY-MM-DD`.
 * All day arithmetic uses UTC epoch days so it is immune to DST and the host time zone.
 */

export type DateKey = string;

const KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isDateKey(value: string): boolean {
  return KEY_RE.test(value);
}

export function keyToParts(key: DateKey): { y: number; m: number; d: number } {
  const match = KEY_RE.exec(key);
  if (!match) throw new Error(`Invalid date key: ${key}`);
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

export function partsToKey(y: number, m: number, d: number): DateKey {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Days since 1970-01-01 for a date key. */
export function keyToEpochDay(key: DateKey): number {
  const { y, m, d } = keyToParts(key);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

export function epochDayToKey(day: number): DateKey {
  const date = new Date(day * 86_400_000);
  return partsToKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
}

export function addDays(key: DateKey, days: number): DateKey {
  return epochDayToKey(keyToEpochDay(key) + days);
}

export function diffDays(a: DateKey, b: DateKey): number {
  return keyToEpochDay(a) - keyToEpochDay(b);
}

/** 0 = Sunday ... 6 = Saturday */
export function weekdayOf(key: DateKey): number {
  // 1970-01-01 was a Thursday (4).
  return (((keyToEpochDay(key) + 4) % 7) + 7) % 7;
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function addMonthsClamped(key: DateKey, months: number): DateKey {
  const { y, m, d } = keyToParts(key);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return partsToKey(ny, nm, Math.min(d, daysInMonth(ny, nm)));
}

export function monthKey(key: DateKey): string {
  return key.slice(0, 7);
}

export function monthRange(month: string): { start: DateKey; end: DateKey } {
  const [y, m] = month.split("-").map(Number);
  return { start: partsToKey(y, m, 1), end: partsToKey(y, m, daysInMonth(y, m)) };
}

export function shiftMonth(month: string, delta: number): string {
  return monthKey(addMonthsClamped(`${month}-01`, delta));
}

export function startOfWeek(key: DateKey, weekStart: 0 | 1): DateKey {
  const dow = weekdayOf(key);
  const offset = (dow - weekStart + 7) % 7;
  return addDays(key, -offset);
}

export function eachDay(start: DateKey, end: DateKey): DateKey[] {
  const out: DateKey[] = [];
  const s = keyToEpochDay(start);
  const e = keyToEpochDay(end);
  for (let i = s; i <= e; i += 1) out.push(epochDayToKey(i));
  return out;
}

export function minKey(a: DateKey, b: DateKey): DateKey {
  return a < b ? a : b;
}

export function maxKey(a: DateKey, b: DateKey): DateKey {
  return a > b ? a : b;
}

/** Local date key for an instant in an IANA time zone. */
export function dateKeyInZone(instant: Date, timeZone: string): DateKey {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Local wall-clock time `HH:MM` for an instant in a time zone. */
export function timeInZone(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return `${get("hour")}:${get("minute")}`;
}

/** Offset (minutes) of the zone from UTC at the given instant. */
export function zoneOffsetMinutes(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour") % 24, get("minute"), get("second"));
  return Math.round((asUtc - Math.floor(instant.getTime() / 1000) * 1000) / 60_000);
}

/** Converts a local date + `HH:MM` in a time zone into a UTC instant. */
export function zonedToInstant(key: DateKey, time: string, timeZone: string): Date {
  const { y, m, d } = keyToParts(key);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  // Two passes handle DST transitions correctly.
  let offset = zoneOffsetMinutes(new Date(guess), timeZone);
  let result = guess - offset * 60_000;
  const offset2 = zoneOffsetMinutes(new Date(result), timeZone);
  if (offset2 !== offset) {
    offset = offset2;
    result = guess - offset * 60_000;
  }
  return new Date(result);
}

/** UTC instants bounding a local day: [start, end). */
export function zonedDayBounds(key: DateKey, timeZone: string): { start: Date; end: Date } {
  return { start: zonedToInstant(key, "00:00", timeZone), end: zonedToInstant(addDays(key, 1), "00:00", timeZone) };
}

export function minutesOfDay(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + (m || 0);
}

export function minutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(24 * 60 - 1, Math.round(minutes)));
  return `${String(Math.floor(clamped / 60)).padStart(2, "0")}:${String(clamped % 60).padStart(2, "0")}`;
}

export function greetingFor(hour: number): "morning" | "afternoon" | "evening" {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  return "evening";
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}
