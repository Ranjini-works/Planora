import { describe, expect, it } from "vitest";
import { addMonthsClamped, dateKeyInZone, startOfWeek, weekdayOf, zonedDayBounds, zonedToInstant } from "../dates";
import { expandOccurrences, nextTaskDueDate, occursOn, untilFromCount, type RecurrenceRule } from "../recurrence";
import { dedupeKeys, deliveryKey, isInQuietHours, uniqueBy } from "../reminders";

describe("time-zone-aware date boundaries", () => {
  it("uses the configured zone, not UTC, for the local date", () => {
    // 2025-03-10T20:00Z is already 11 March 01:30 in Asia/Kolkata (UTC+5:30)
    const instant = new Date("2025-03-10T20:00:00Z");
    expect(dateKeyInZone(instant, "Asia/Kolkata")).toBe("2025-03-11");
    expect(dateKeyInZone(instant, "UTC")).toBe("2025-03-10");
    expect(dateKeyInZone(instant, "America/New_York")).toBe("2025-03-10");
  });

  it("computes local day bounds as UTC instants", () => {
    const { start, end } = zonedDayBounds("2025-03-11", "Asia/Kolkata");
    expect(start.toISOString()).toBe("2025-03-10T18:30:00.000Z");
    expect(end.toISOString()).toBe("2025-03-11T18:30:00.000Z");
  });

  it("handles DST transitions", () => {
    // New York springs forward on 2025-03-09; that day is 23 hours long.
    const { start, end } = zonedDayBounds("2025-03-09", "America/New_York");
    expect((end.getTime() - start.getTime()) / 3_600_000).toBe(23);
    expect(zonedToInstant("2025-07-01", "09:00", "America/New_York").toISOString()).toBe("2025-07-01T13:00:00.000Z");
  });

  it("computes weekdays and week starts", () => {
    expect(weekdayOf("2025-03-10")).toBe(1);
    expect(startOfWeek("2025-03-12", 1)).toBe("2025-03-10");
    expect(startOfWeek("2025-03-12", 0)).toBe("2025-03-09");
    expect(addMonthsClamped("2025-01-31", 1)).toBe("2025-02-28");
  });
});

describe("recurring event expansion", () => {
  const base: RecurrenceRule = { freq: "weekly", interval: 1, weekdays: [1, 3], until: null, exdates: [] };

  it("expands weekly on selected weekdays", () => {
    expect(expandOccurrences("2025-03-03", base, "2025-03-01", "2025-03-16")).toEqual([
      "2025-03-03", "2025-03-05", "2025-03-10", "2025-03-12",
    ]);
  });

  it("respects interval, until and exdates without duplicates", () => {
    const rule: RecurrenceRule = { ...base, interval: 2, until: "2025-03-31", exdates: ["2025-03-19"] };
    const days = expandOccurrences("2025-03-03", rule, "2025-03-01", "2025-04-30");
    expect(days).toEqual(["2025-03-03", "2025-03-05", "2025-03-17", "2025-03-31"]);
    expect(new Set(days).size).toBe(days.length);
  });

  it("supports daily, monthly and yearly rules", () => {
    expect(expandOccurrences("2025-03-01", { ...base, freq: "daily", interval: 3 }, "2025-03-01", "2025-03-10")).toEqual([
      "2025-03-01", "2025-03-04", "2025-03-07", "2025-03-10",
    ]);
    expect(occursOn("2025-01-31", { ...base, freq: "monthly" }, "2025-03-31")).toBe(true);
    expect(occursOn("2025-01-31", { ...base, freq: "monthly" }, "2025-02-28")).toBe(false);
    expect(occursOn("2024-02-10", { ...base, freq: "yearly" }, "2026-02-10")).toBe(true);
  });

  it("never returns dates before the series start", () => {
    expect(expandOccurrences("2025-03-10", base, "2025-03-01", "2025-03-09")).toEqual([]);
  });

  it("converts an occurrence count into an until date", () => {
    expect(untilFromCount("2025-03-03", { freq: "weekly", interval: 1, weekdays: [1, 3] }, 3)).toBe("2025-03-10");
  });
});

describe("recurring tasks", () => {
  it("computes the next due date", () => {
    expect(nextTaskDueDate("2025-03-10", "daily", 1, [], null)).toBe("2025-03-11");
    expect(nextTaskDueDate("2025-03-14", "weekdays", 1, [], null)).toBe("2025-03-17");
    expect(nextTaskDueDate("2025-01-31", "monthly", 1, [], null)).toBe("2025-02-28");
    expect(nextTaskDueDate("2025-03-10", "custom", 1, [2, 4], null)).toBe("2025-03-11");
    expect(nextTaskDueDate("2025-03-10", "weekly", 1, [], "2025-03-15")).toBeNull();
  });
});

describe("reminder deduplication", () => {
  it("produces stable keys", () => {
    expect(dedupeKeys.task("t1", "2025-03-10", 30)).toBe(dedupeKeys.task("t1", "2025-03-10", 30));
    expect(dedupeKeys.event("e1", "2025-03-10", 10)).not.toBe(dedupeKeys.event("e1", "2025-03-11", 10));
    expect(deliveryKey("n1", "s1")).toBe("n1:s1");
  });

  it("drops duplicates on retry", () => {
    const attempts = [
      { key: dedupeKeys.habit("h1", "2025-03-10") },
      { key: dedupeKeys.habit("h1", "2025-03-10") },
      { key: dedupeKeys.habit("h1", "2025-03-11") },
    ];
    expect(uniqueBy(attempts, (a) => a.key)).toHaveLength(2);
  });

  it("evaluates quiet hours that wrap midnight", () => {
    expect(isInQuietHours("23:00", "22:00", "07:00")).toBe(true);
    expect(isInQuietHours("06:59", "22:00", "07:00")).toBe(true);
    expect(isInQuietHours("07:00", "22:00", "07:00")).toBe(false);
    expect(isInQuietHours("13:00", "12:00", "14:00")).toBe(true);
  });
});
