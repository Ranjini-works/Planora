"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowDownRight, ArrowUpRight, CheckCircle2, ChevronLeft, ChevronRight, PiggyBank, Plus, Receipt, Search, Settings2, Wallet } from "lucide-react";
import { PageHeader, EmptyState, ErrorState, LoadingCards, Tabs, StatCard, ProgressBar, Badge } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, TextField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { useNow, useRows } from "@/lib/data/hooks";
import { useProfile } from "@/lib/data/profile";
import { getSupabase } from "@/lib/supabase/client";
import { monthKey, monthRange, shiftMonth } from "@/lib/calculations/dates";
import { billDueDate, budgetStatus, categoryBreakdown, goalProgress, isBillPaidForMonth, monthSummary } from "@/lib/calculations/finance";
import { formatMoney, minorToDecimalString, parseMoneyToMinor } from "@/lib/calculations/money";
import { fmt } from "@/lib/format";
import { toneClass } from "@/config/branding";
import { cn, errorMessage } from "@/lib/utils";
import type { FinanceTransaction, RecurringBill, SavingsContribution, SavingsGoal } from "@/types/db";
import { BillDialog, CategoryDialog, ContributionDialog, GoalDialog, TransactionFormDialog, useFinanceCategories } from "./finance-forms";

type Tab = "overview" | "transactions" | "savings" | "bills" | "categories";

export function FinanceView() {
  const params = useSearchParams();
  const { today } = useNow();
  const { profile, updateProfile } = useProfile();
  const cur = profile.currency;
  const money = (m: number) => formatMoney(m, cur);
  const [month, setMonth] = useState(monthKey(today));
  const [tab, setTab] = useState<Tab>((params.get("tab") as Tab) || "overview");
  const [txDialog, setTxDialog] = useState<{ open: boolean; tx?: FinanceTransaction | null; kind?: "expense" | "income" }>({ open: false });
  const [goalDialog, setGoalDialog] = useState<{ open: boolean; goal?: SavingsGoal | null }>({ open: false });
  const [contribGoal, setContribGoal] = useState<SavingsGoal | null>(null);
  const [billDialog, setBillDialog] = useState<{ open: boolean; bill?: RecurringBill | null }>({ open: false });
  const [catDialog, setCatDialog] = useState<{ open: boolean; category?: import("@/types/db").FinanceCategory | null }>({ open: false });
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [query, setQuery] = useState("");
  const { start, end } = monthRange(month);
  const qc = useQueryClient();
  const toast = useToast();

  const txQ = useRows<FinanceTransaction[]>(["finance_transactions", month], (sb) => sb.from("finance_transactions").select("*").gte("occurred_on", start).lte("occurred_on", end).order("occurred_on", { ascending: false }).order("created_at", { ascending: false }));
  const historyQ = useRows<Pick<FinanceTransaction, "kind" | "amount_minor" | "occurred_on" | "category_id">[]>(["finance_transactions", "history", month], (sb) =>
    sb.from("finance_transactions").select("kind,amount_minor,occurred_on,category_id").gte("occurred_on", monthRange(shiftMonth(month, -5)).start).lte("occurred_on", end),
  );
  const goalsQ = useRows<SavingsGoal[]>(["savings_goals"], (sb) => sb.from("savings_goals").select("*").order("created_at"));
  const contribQ = useRows<SavingsContribution[]>(["savings_contributions"], (sb) => sb.from("savings_contributions").select("*").order("contributed_on", { ascending: false }).limit(5000));
  const billsQ = useRows<RecurringBill[]>(["recurring_bills"], (sb) => sb.from("recurring_bills").select("*").order("due_day"));
  const catsQ = useFinanceCategories();

  const txs = useMemo(() => txQ.data ?? [], [txQ.data]);
  const contributions = useMemo(() => contribQ.data ?? [], [contribQ.data]);
  const categories = useMemo(() => catsQ.data ?? [], [catsQ.data]);
  const catById = new Map(categories.map((c) => [c.id, c]));
  const summary = monthSummary(txs, contributions, month);
  const breakdown = categoryBreakdown(txs, month);
  const budget = budgetStatus(summary.expense, profile.monthly_budget_minor);
  const goals = (goalsQ.data ?? []).filter((g) => !g.archived);
  const totalSaved = contributions.reduce((a, c) => a + c.amount_minor, 0);
  const totalTarget = goals.reduce((a, g) => a + g.target_minor, 0);
  const history = Array.from({ length: 6 }, (_, i) => shiftMonth(month, i - 5)).map((m) => ({ m, ...monthSummary(historyQ.data ?? [], contributions, m) }));
  const maxHist = Math.max(1, ...history.map((h) => Math.max(h.income, h.expense)));

  const bills = billsQ.data ?? [];
  const currentMonth = monthKey(today);

  async function markBillPaid(bill: RecurringBill) {
    const sb = getSupabase();
    const { error } = await sb.from("finance_transactions").insert({ kind: "expense", amount_minor: bill.amount_minor, occurred_on: today, category_id: bill.category_id, description: bill.name, bill_id: bill.id });
    if (error) return toast.error(errorMessage(error));
    await sb.from("recurring_bills").update({ last_paid_on: today }).eq("id", bill.id);
    qc.invalidateQueries({ queryKey: ["finance_transactions"] });
    qc.invalidateQueries({ queryKey: ["recurring_bills"] });
    toast.success(`${bill.name} paid and recorded as an expense`);
  }

  const filteredTx = txs.filter((t) => !query.trim() || [t.description, t.note, catById.get(t.category_id ?? "")?.name].some((v) => v?.toLowerCase().includes(query.trim().toLowerCase())));

  if (txQ.error) return <ErrorState onRetry={() => txQ.refetch()} />;

  return (
    <div>
      <PageHeader
        title="Finance"
        description="Manual money tracking: spending, income, savings goals and bills."
        actions={
          <>
            <div className="flex items-center gap-1 rounded-full border border-line bg-surface px-1 py-1">
              <Button size="icon-sm" variant="ghost" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft className="h-4 w-4" /></Button>
              <span className="min-w-[120px] text-center text-sm font-semibold">{fmt.monthYear(start)}</span>
              <Button size="icon-sm" variant="ghost" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight className="h-4 w-4" /></Button>
            </div>
            <Button onClick={() => setTxDialog({ open: true, kind: "income" })}><ArrowDownRight className="h-4 w-4" /> Income</Button>
            <Button variant="primary" onClick={() => setTxDialog({ open: true, kind: "expense" })}><Plus className="h-4 w-4" /> Expense</Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard tone="sage" label="Income" value={money(summary.income)} sub={fmt.monthYear(start)} />
        <StatCard tone="peach" label="Spent" value={money(summary.expense)} sub={budget.percentage !== null ? `${Math.round(budget.percentage)}% of ${money(profile.monthly_budget_minor!)} budget` : "No monthly budget set"} />
        <StatCard tone={summary.net >= 0 ? "blue" : "rose"} label="Net flow" value={money(summary.net)} sub="Income minus spending" />
        <StatCard tone="lavender" label="Saved this month" value={money(summary.savings)} sub="Kept separate from spending" />
      </div>

      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[
        { value: "overview", label: "Overview" },
        { value: "transactions", label: "Transactions", count: txs.length },
        { value: "savings", label: "Piggy bank" },
        { value: "bills", label: "Bills", count: bills.filter((b) => b.active).length },
        { value: "categories", label: "Categories" },
      ]} />

      {txQ.isLoading ? <LoadingCards count={2} /> : tab === "overview" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-emph">Spending by category</h2>
              <Button size="sm" variant="ghost" onClick={() => setBudgetOpen(true)}><Settings2 className="h-4 w-4" /> Budget</Button>
            </div>
            {profile.monthly_budget_minor ? (
              <div className="mb-5">
                <div className="mb-1 flex justify-between text-sm"><span className="font-semibold">Monthly budget</span><span className={cn(budget.over && "font-semibold text-danger")}>{money(summary.expense)} / {money(profile.monthly_budget_minor)}</span></div>
                <ProgressBar value={budget.percentage ?? 0} tone={budget.over ? "rose" : "sage"} label="Monthly budget used" />
                {budget.over ? <p className="mt-1 text-[12.5px] font-semibold text-danger">Over budget by {money(-(budget.remaining ?? 0))}</p> : null}
              </div>
            ) : null}
            {breakdown.length === 0 ? <EmptyState icon={Receipt} tone="peach" title="No spending this month" description="Add an expense to see where your money goes." /> : (
              <ul className="space-y-3.5">
                {breakdown.map((b) => {
                  const c = b.categoryId ? catById.get(b.categoryId) : undefined;
                  const cb = budgetStatus(b.total, c?.monthly_budget_minor ?? null);
                  return (
                    <li key={b.categoryId ?? "none"} className={toneClass(c?.color ?? "neutral")}>
                      <div className="mb-1 flex justify-between text-sm">
                        <span className="flex items-center gap-2 font-semibold"><span className="h-2.5 w-2.5 rounded-full bg-[var(--tone-ink)]" />{c?.name ?? "Uncategorised"}</span>
                        <span className={cn(cb.over && "font-semibold text-danger")}>{money(b.total)}{c?.monthly_budget_minor ? <span className="text-muted"> / {money(c.monthly_budget_minor)}</span> : null}</span>
                      </div>
                      <ProgressBar value={cb.percentage ?? (summary.expense ? (b.total / summary.expense) * 100 : 0)} tone={cb.over ? "rose" : c?.color ?? "neutral"} label={`${c?.name ?? "Uncategorised"} spending`} />
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
          <section className="card p-5">
            <h2 className="text-emph mb-4">Last 6 months</h2>
            <div className="flex h-44 items-end gap-3" role="img" aria-label={history.map((h) => `${fmt.monthShort(`${h.m}-01`)}: income ${money(h.income)}, spent ${money(h.expense)}`).join("; ")}>
              {history.map((h) => (
                <button key={h.m} type="button" onClick={() => setMonth(h.m)} className={cn("flex flex-1 flex-col items-center gap-1.5 rounded-xl py-1", h.m === month && "bg-surface-soft")}>
                  <div className="flex h-36 items-end gap-1">
                    <span className="w-3 rounded-t-md bg-sage-strong/80" style={{ height: `${(h.income / maxHist) * 100}%` }} />
                    <span className="w-3 rounded-t-md bg-peach-strong/80" style={{ height: `${(h.expense / maxHist) * 100}%` }} />
                  </div>
                  <span className="text-[11px] text-muted">{fmt.monthShort(`${h.m}-01`)}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex gap-4 text-[12px] text-muted"><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-sage-strong" /> Income</span><span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-peach-strong" /> Spent</span></div>
            <div className="mt-5 rounded-2xl bg-lavender/60 p-4">
              <p className="flex items-center gap-2 text-sm font-semibold"><PiggyBank className="h-4 w-4" /> Piggy bank</p>
              <p className="mt-1 text-[26px] font-bold">{money(totalSaved)}</p>
              {totalTarget ? <ProgressBar value={(totalSaved / totalTarget) * 100} tone="lavender" label="Savings progress" className="mt-2" /> : null}
              <p className="mt-1 text-[12.5px] text-muted">{totalTarget ? `of ${money(totalTarget)} across ${goals.length} goal${goals.length === 1 ? "" : "s"}` : "Create a goal to start saving"}</p>
            </div>
          </section>
        </div>
      ) : tab === "transactions" ? (
        <section className="card p-5">
          <div className="relative mb-4">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search this month" aria-label="Search transactions" className="pl-9" />
          </div>
          {filteredTx.length === 0 ? <EmptyState icon={Wallet} tone="sage" title="No transactions" description="Use the Expense and Income buttons to record money in and out." /> : (
            <ul className="divide-y divide-line">
              {filteredTx.map((t) => {
                const c = t.category_id ? catById.get(t.category_id) : undefined;
                return (
                  <li key={t.id}>
                    <button type="button" onClick={() => setTxDialog({ open: true, tx: t })} className="flex w-full items-center gap-3 py-3 text-left">
                      <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--tone-bg)] text-[var(--tone-ink)]", toneClass(c?.color ?? (t.kind === "income" ? "sage" : "neutral")))}>
                        {t.kind === "income" ? <ArrowDownRight className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold">{t.description}</span>
                        <span className="text-[12.5px] text-muted">{fmt.short(t.occurred_on)} · {c?.name ?? "Uncategorised"}{t.bill_id ? " · bill" : ""}</span>
                      </span>
                      <span className={cn("font-semibold tabular-nums", t.kind === "income" ? "text-sage-strong" : "")}>{t.kind === "income" ? "+" : "−"}{money(t.amount_minor)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : tab === "savings" ? (
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div><p className="eyebrow">Total saved</p><p className="text-[32px] font-bold">{money(totalSaved)}</p></div>
            <Button variant="primary" onClick={() => setGoalDialog({ open: true })}><Plus className="h-4 w-4" /> New goal</Button>
          </div>
          {goals.length === 0 ? <div className="card"><EmptyState icon={PiggyBank} tone="lavender" title="No savings goals yet" description="Set a target, then add money whenever you put some aside." /></div> : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {goals.map((g) => {
                const list = contributions.filter((c) => c.goal_id === g.id);
                const p = goalProgress(list, g.target_minor);
                return (
                  <article key={g.id} className={cn("card-soft p-5", toneClass(g.color))}>
                    <div className="flex items-start justify-between gap-2">
                      <div><h3 className="text-[17px] font-bold">{g.name}</h3>{g.target_date ? <p className="text-[12.5px] text-muted">by {fmt.shortYear(g.target_date)}</p> : null}</div>
                      <Button size="icon-sm" variant="ghost" aria-label={`Edit ${g.name}`} onClick={() => setGoalDialog({ open: true, goal: g })}><Settings2 className="h-4 w-4" /></Button>
                    </div>
                    <p className="mt-3 text-[24px] font-bold">{money(p.saved)} <span className="text-sm font-medium text-muted">of {money(g.target_minor)}</span></p>
                    <ProgressBar value={p.percentage} tone={g.color} className="mt-2" label={`${g.name} progress`} />
                    <p className="mt-1 text-[12.5px] text-muted">{p.remaining ? `${money(p.remaining)} to go` : "Goal reached 🎉"}</p>
                    <Button size="sm" variant="primary" className="mt-4 w-full" onClick={() => setContribGoal(g)}><Plus className="h-4 w-4" /> Add money</Button>
                    {list.length ? (
                      <details className="mt-3 text-sm">
                        <summary className="cursor-pointer text-[12.5px] font-semibold text-muted">History ({list.length})</summary>
                        <ul className="mt-2 space-y-1">{list.slice(0, 20).map((c) => <li key={c.id} className="flex justify-between text-[13px]"><span>{fmt.short(c.contributed_on)}{c.note ? ` · ${c.note}` : ""}</span><span className={c.amount_minor < 0 ? "text-danger" : ""}>{c.amount_minor < 0 ? "−" : "+"}{money(Math.abs(c.amount_minor))}</span></li>)}</ul>
                      </details>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : tab === "bills" ? (
        <section className="card p-5">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-emph">Recurring bills</h2><Button size="sm" variant="primary" onClick={() => setBillDialog({ open: true })}><Plus className="h-4 w-4" /> Add bill</Button></div>
          {bills.length === 0 ? <EmptyState icon={Receipt} tone="butter" title="No bills yet" description="Add rent, subscriptions or recharges to get due-date reminders." /> : (
            <ul className="divide-y divide-line">
              {bills.map((b) => {
                const due = billDueDate(b.due_day, currentMonth);
                const paid = isBillPaidForMonth(b.last_paid_on, currentMonth);
                const overdue = !paid && due < today;
                return (
                  <li key={b.id} className={cn("flex flex-wrap items-center gap-3 py-3", !b.active && "opacity-50")}>
                    <button type="button" onClick={() => setBillDialog({ open: true, bill: b })} className="min-w-0 flex-1 text-left">
                      <p className="font-semibold">{b.name}</p>
                      <p className={cn("text-[12.5px] text-muted", overdue && "font-semibold text-danger")}>{money(b.amount_minor)} · due {fmt.short(due)}{overdue ? " · overdue" : ""}</p>
                    </button>
                    {paid ? <Badge tone="sage"><CheckCircle2 className="h-3.5 w-3.5" /> Paid {fmt.short(b.last_paid_on!)}</Badge> : b.active ? <Button size="sm" onClick={() => markBillPaid(b)}>Mark paid</Button> : <Badge>Inactive</Badge>}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : (
        <section className="card p-5">
          <div className="mb-4 flex items-center justify-between"><h2 className="text-emph">Categories & budgets</h2><Button size="sm" variant="primary" onClick={() => setCatDialog({ open: true })}><Plus className="h-4 w-4" /> Add</Button></div>
          {(["expense", "income"] as const).map((k) => (
            <div key={k} className="mb-5">
              <p className="eyebrow mb-2">{k === "expense" ? "Spending" : "Income"}</p>
              <ul className="flex flex-wrap gap-2">
                {categories.filter((c) => c.kind === k).map((c) => (
                  <li key={c.id}><button type="button" onClick={() => setCatDialog({ open: true, category: c })} className={cn("rounded-full bg-[var(--tone-bg)] px-3.5 py-1.5 text-sm font-semibold", toneClass(c.color))}>{c.name}{c.monthly_budget_minor ? ` · ${money(c.monthly_budget_minor)}` : ""}</button></li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      <TransactionFormDialog open={txDialog.open} tx={txDialog.tx} defaultKind={txDialog.kind} onClose={() => setTxDialog({ open: false })} />
      <GoalDialog open={goalDialog.open} goal={goalDialog.goal} onClose={() => setGoalDialog({ open: false })} />
      <ContributionDialog open={!!contribGoal} goal={contribGoal} onClose={() => setContribGoal(null)} />
      <BillDialog open={billDialog.open} bill={billDialog.bill} onClose={() => setBillDialog({ open: false })} />
      <CategoryDialog open={catDialog.open} category={catDialog.category} count={categories.length} onClose={() => setCatDialog({ open: false })} />
      <BudgetDialog open={budgetOpen} onClose={() => setBudgetOpen(false)} current={profile.monthly_budget_minor} currency={cur} onSave={(v) => updateProfile({ monthly_budget_minor: v })} />
    </div>
  );
}

function BudgetDialog({ open, onClose, current, currency, onSave }: { open: boolean; onClose: () => void; current: number | null; currency: string; onSave: (v: number | null) => Promise<unknown> }) {
  const [value, setValue] = useState("");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open) setValue(current ? minorToDecimalString(current, currency) : "");
  }, [open, current, currency]);
  return (
    <Dialog open={open} onClose={onClose} title="Monthly budget" size="sm"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" onClick={async () => { await onSave(value.trim() ? parseMoneyToMinor(value, currency) : null); onClose(); }}>Save</Button></>}>
      <TextField label={`Total monthly spending budget (${currency})`} inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} hint="Leave empty to remove the budget. Category budgets are set under Categories." />
    </Dialog>
  );
}
