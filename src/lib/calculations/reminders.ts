/** Dedupe keys mirror the SQL generator so retries never create duplicate notifications. */
export const dedupeKeys = {
  task: (id: string, due: string, lead: number) => `task:${id}:${due}:${lead}`,
  taskOverdue: (id: string, due: string) => `task-overdue:${id}:${due}`,
  event: (id: string, day: string, lead: number) => `event:${id}:${day}:${lead}`,
  cls: (slotId: string, day: string) => `class:${slotId}:${day}`,
  habit: (id: string, day: string) => `habit:${id}:${day}`,
  water: (day: string, slot: number) => `water:${day}:${slot}`,
  bill: (id: string, due: string) => `bill:${id}:${due}`,
  reminder: (id: string) => `reminder:${id}`,
};

/** Idempotency key for a single push attempt to one device. */
export function deliveryKey(notificationId: string, subscriptionId: string): string {
  return `${notificationId}:${subscriptionId}`;
}

/** Inclusive start, exclusive end; windows may wrap midnight (22:00 → 07:00). */
export function isInQuietHours(time: string, start: string, end: string): boolean {
  const t = toMin(time);
  const s = toMin(start);
  const e = toMin(end);
  if (s === e) return false;
  if (s < e) return t >= s && t < e;
  return t >= s || t < e;
}

function toMin(v: string): number {
  const [h, m] = v.split(":").map(Number);
  return h * 60 + (m || 0);
}

/** Removes duplicate items by key while keeping the first occurrence. */
export function uniqueBy<T>(items: ReadonlyArray<T>, key: (item: T) => string): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const k = key(item);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out;
}
