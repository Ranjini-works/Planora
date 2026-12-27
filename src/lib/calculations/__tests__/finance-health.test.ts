import { describe, expect, it } from "vitest";
import { billDueDate, budgetStatus, categoryBreakdown, goalProgress, isBillPaidForMonth, monthSummary, type TxLike } from "../finance";
import { formatMoney, minorToDecimalString, parseMoneyToMinor } from "../money";
import { progressPct, sleepDurationMinutes, waterTotal } from "../health";

describe("money parsing", () => {
  it("parses decimal strings into minor units without float error", () => {
    expect(parseMoneyToMinor("0.1")).toBe(10);
    expect(parseMoneyToMinor("0.2")).toBe(20);
    expect(parseMoneyToMinor("1,234.56")).toBe(123456);
    expect(parseMoneyToMinor("₹ 99")).toBe(9900);
    expect(parseMoneyToMinor("19.999")).toBeNull();
    expect(parseMoneyToMinor("-5")).toBeNull();
    expect(parseMoneyToMinor("abc")).toBeNull();
  });

  it("supports zero-decimal currencies", () => {
    expect(parseMoneyToMinor("500", "JPY")).toBe(500);
    expect(minorToDecimalString(500, "JPY")).toBe("500");
  });

  it("round-trips", () => {
    expect(minorToDecimalString(123456)).toBe("1234.56");
    expect(minorToDecimalString(5)).toBe("0.05");
    expect(formatMoney(150000, "INR")).toContain("1,500");
  });
});

describe("monthly finance totals", () => {
  const txs: TxLike[] = [
    { kind: "income", amount_minor: 5000000, occurred_on: "2025-03-01", category_id: "salary" },
    { kind: "expense", amount_minor: 12345, occurred_on: "2025-03-02", category_id: "food" },
    { kind: "expense", amount_minor: 10, occurred_on: "2025-03-31", category_id: "food" },
    { kind: "expense", amount_minor: 20, occurred_on: "2025-03-15", category_id: "travel" },
    { kind: "expense", amount_minor: 99999, occurred_on: "2025-04-01", category_id: "food" },
  ];
  const contributions = [
    { amount_minor: 100000, contributed_on: "2025-03-10" },
    { amount_minor: 50000, contributed_on: "2025-02-10" },
  ];

  it("sums only the selected local month", () => {
    const s = monthSummary(txs, contributions, "2025-03");
    expect(s.income).toBe(5000000);
    expect(s.expense).toBe(12375);
    expect(s.net).toBe(5000000 - 12375);
  });

  it("keeps savings contributions out of expenses", () => {
    const s = monthSummary(txs, contributions, "2025-03");
    expect(s.savings).toBe(100000);
    expect(s.expense).toBe(12375);
    expect(s.unallocated).toBe(s.net - 100000);
  });

  it("breaks down by category, largest first", () => {
    const b = categoryBreakdown(txs, "2025-03");
    expect(b[0]).toEqual({ categoryId: "food", total: 12355 });
    expect(b[1]).toEqual({ categoryId: "travel", total: 20 });
  });

  it("computes goal and budget progress", () => {
    expect(goalProgress([{ amount_minor: 2500 }, { amount_minor: 2500 }], 10000)).toEqual({ saved: 5000, remaining: 5000, percentage: 50 });
    expect(budgetStatus(1200, 1000).over).toBe(true);
    expect(budgetStatus(500, null).percentage).toBeNull();
  });

  it("clamps bill due dates and tracks payment", () => {
    expect(billDueDate(31, "2025-02")).toBe("2025-02-28");
    expect(billDueDate(5, "2025-03")).toBe("2025-03-05");
    expect(isBillPaidForMonth("2025-03-02", "2025-03")).toBe(true);
    expect(isBillPaidForMonth("2025-02-28", "2025-03")).toBe(false);
  });
});

describe("water and sleep", () => {
  const logs = [
    { amount_ml: 250, log_date: "2025-03-10" },
    { amount_ml: 500, log_date: "2025-03-10" },
    { amount_ml: 750, log_date: "2025-03-09" },
  ];
  it("sums water for the selected local date", () => {
    expect(waterTotal(logs, "2025-03-10")).toBe(750);
    expect(waterTotal(logs, "2025-03-11")).toBe(0);
  });
  it("caps progress at 100%", () => {
    expect(progressPct(750, 2000)).toBe(37.5);
    expect(progressPct(3000, 2000)).toBe(100);
  });
  it("handles sleep across midnight", () => {
    expect(sleepDurationMinutes("23:30", "07:00")).toBe(450);
    expect(sleepDurationMinutes("01:00", "08:15")).toBe(435);
  });
});
