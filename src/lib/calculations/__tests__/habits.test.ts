import { describe, expect, it } from "vitest";
import { bestStreak, completionRate, currentStreak, dayState, toLogMap, type HabitLike } from "../habits";

const daily: HabitLike = { weekdays: [0, 1, 2, 3, 4, 5, 6], start_date: "2025-01-01", target_type: "check", target_value: null };
// Mon / Wed / Fri
const mwf: HabitLike = { ...daily, weekdays: [1, 3, 5] };
const log = (log_date: string, value = 1, completed = true) => ({ log_date, value, completed });

describe("daily habit streaks", () => {
  it("counts consecutive completed days ending today", () => {
    const logs = toLogMap([log("2025-03-08"), log("2025-03-09"), log("2025-03-10")]);
    expect(currentStreak(daily, logs, "2025-03-10")).toBe(3);
  });

  it("does not break the streak just because today is not done yet", () => {
    const logs = toLogMap([log("2025-03-08"), log("2025-03-09")]);
    expect(currentStreak(daily, logs, "2025-03-10")).toBe(2);
  });

  it("breaks on a missed past day", () => {
    const logs = toLogMap([log("2025-03-07"), log("2025-03-09"), log("2025-03-10")]);
    expect(currentStreak(daily, logs, "2025-03-10")).toBe(2);
    expect(bestStreak(daily, logs, "2025-03-10")).toBe(2);
  });

  it("ignores logs that are not completed", () => {
    const logs = toLogMap([log("2025-03-09", 0, false), log("2025-03-10")]);
    expect(currentStreak(daily, logs, "2025-03-10")).toBe(1);
  });
});

describe("selected-weekday habits", () => {
  // 2025-03-03 Mon, 03-05 Wed, 03-07 Fri, 03-10 Mon
  it("skips unscheduled days in streaks", () => {
    const logs = toLogMap([log("2025-03-03"), log("2025-03-05"), log("2025-03-07"), log("2025-03-10")]);
    expect(currentStreak(mwf, logs, "2025-03-11")).toBe(4);
  });

  it("calculates completion only from scheduled days", () => {
    const logs = toLogMap([log("2025-03-03"), log("2025-03-07")]);
    const rate = completionRate(mwf, logs, "2025-03-01", "2025-03-31", "2025-03-09");
    // scheduled up to 9th: 3rd, 5th, 7th
    expect(rate.scheduled).toBe(3);
    expect(rate.done).toBe(2);
    expect(rate.percentage).toBeCloseTo(66.667, 2);
  });

  it("never counts future days as missed", () => {
    const rate = completionRate(mwf, toLogMap([]), "2025-03-10", "2025-03-31", "2025-03-09");
    expect(rate.scheduled).toBe(0);
    expect(rate.percentage).toBeNull();
    expect(dayState(mwf, undefined, "2025-03-12", "2025-03-09")).toBe("future");
  });

  it("does not count today against completion until it is done", () => {
    const logs = toLogMap([log("2025-03-03")]);
    const before = completionRate(mwf, logs, "2025-03-03", "2025-03-03", "2025-03-03");
    expect(before.percentage).toBe(100);
    const pending = completionRate(mwf, toLogMap([]), "2025-03-03", "2025-03-03", "2025-03-03");
    expect(pending.scheduled).toBe(0);
    expect(dayState(mwf, undefined, "2025-03-03", "2025-03-03")).toBe("pending");
  });

  it("respects the habit start date", () => {
    const h = { ...daily, start_date: "2025-03-09" };
    const rate = completionRate(h, toLogMap([log("2025-03-09")]), "2025-03-01", "2025-03-31", "2025-03-10");
    expect(rate.scheduled).toBe(1);
  });
});

describe("quantity habits", () => {
  const read: HabitLike = { ...daily, target_type: "quantity", target_value: 20 };
  it("is complete only once the target value is reached", () => {
    const logs = toLogMap([log("2025-03-09", 25), log("2025-03-10", 10)]);
    expect(currentStreak(read, logs, "2025-03-10")).toBe(1);
    expect(dayState(read, logs.get("2025-03-10"), "2025-03-10", "2025-03-10")).toBe("partial");
  });
});
