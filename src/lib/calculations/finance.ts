import type { DateKey } from "./dates";

export interface TxLike {
  kind: "income" | "expense";
  amount_minor: number;
  occurred_on: DateKey;
  category_id: string | null;
}

export interface ContributionLike {
  amount_minor: number;
  contributed_on: DateKey;
}

export interface MonthSummary {
  income: number;
  expense: number;
  /** income - expense. Savings contributions are reported separately and never treated as expenses. */
  net: number;
  savings: number;
  /** net - savings: what is left after moving money into savings */
  unallocated: number;
}

export function inMonth(day: DateKey, month: string): boolean {
  return day.slice(0, 7) === month;
}

export function monthSummary(txs: ReadonlyArray<TxLike>, contributions: ReadonlyArray<ContributionLike>, month: string): MonthSummary {
  let income = 0;
  let expense = 0;
  for (const t of txs) {
    if (!inMonth(t.occurred_on, month)) continue;
    if (t.kind === "income") income += t.amount_minor;
    else expense += t.amount_minor;
  }
  let savings = 0;
  for (const c of contributions) if (inMonth(c.contributed_on, month)) savings += c.amount_minor;
  const net = income - expense;
  return { income, expense, net, savings, unallocated: net - savings };
}

export function categoryBreakdown(txs: ReadonlyArray<TxLike>, month: string, kind: "income" | "expense" = "expense") {
  const map = new Map<string | null, number>();
  for (const t of txs) {
    if (t.kind !== kind || !inMonth(t.occurred_on, month)) continue;
    map.set(t.category_id, (map.get(t.category_id) ?? 0) + t.amount_minor);
  }
  return [...map.entries()].map(([categoryId, total]) => ({ categoryId, total })).sort((a, b) => b.total - a.total);
}

export function goalProgress(contributions: ReadonlyArray<{ amount_minor: number }>, target: number) {
  const saved = contributions.reduce((sum, c) => sum + c.amount_minor, 0);
  return { saved, remaining: Math.max(0, target - saved), percentage: target > 0 ? Math.min(100, (saved / target) * 100) : 0 };
}

export function budgetStatus(spent: number, budget: number | null) {
  if (!budget) return { percentage: null as number | null, over: false, remaining: null as number | null };
  return { percentage: (spent / budget) * 100, over: spent > budget, remaining: budget - spent };
}

/** Due date of a monthly bill in a given month, clamped to the month length. */
export function billDueDate(dueDay: number, month: string): DateKey {
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${month}-${String(Math.min(dueDay, last)).padStart(2, "0")}`;
}

export function isBillPaidForMonth(lastPaidOn: DateKey | null, month: string): boolean {
  return !!lastPaidOn && lastPaidOn >= `${month}-01`;
}
