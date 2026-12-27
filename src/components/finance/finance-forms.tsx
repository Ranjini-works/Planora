"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Select, Switch, Textarea, TextField } from "@/components/ui/field";
import { Segmented } from "@/components/ui/misc";
import { TonePicker } from "@/components/ui/tone-picker";
import { useConfirm } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { useNow, useRows, useTable } from "@/lib/data/hooks";
import { useProfile } from "@/lib/data/profile";
import { minorToDecimalString, parseMoneyToMinor } from "@/lib/calculations/money";
import type { FinanceCategory, FinanceTransaction, RecurringBill, SavingsContribution, SavingsGoal } from "@/types/db";

export function useFinanceCategories() {
  return useRows<FinanceCategory[]>(["finance_categories"], (sb) => sb.from("finance_categories").select("*").order("kind").order("position"));
}

export function TransactionFormDialog({ open, onClose, tx, defaultKind = "expense" }: { open: boolean; onClose: () => void; tx?: FinanceTransaction | null; defaultKind?: "expense" | "income" }) {
  const { profile } = useProfile();
  const { today } = useNow();
  const toast = useToast();
  const confirm = useConfirm();
  const { insert, update, remove } = useTable<FinanceTransaction>("finance_transactions");
  const { data: categories = [] } = useFinanceCategories();
  const [d, setD] = useState({ kind: defaultKind as "expense" | "income", amount: "", date: today, category_id: "", description: "", note: "" });
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setD({
      kind: tx?.kind ?? defaultKind,
      amount: tx ? minorToDecimalString(tx.amount_minor, profile.currency) : "",
      date: tx?.occurred_on ?? today,
      category_id: tx?.category_id ?? "",
      description: tx?.description ?? "",
      note: tx?.note ?? "",
    });
    setError(null);
  }, [open, tx, defaultKind, today, profile.currency]);
  const cats = categories.filter((c) => c.kind === d.kind);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const minor = parseMoneyToMinor(d.amount, profile.currency);
    if (!minor || minor <= 0) return setError("Enter a valid amount, e.g. 249.50");
    if (!d.description.trim()) return setError("Add a short description");
    const row = { kind: d.kind, amount_minor: minor, occurred_on: d.date, category_id: d.category_id || null, description: d.description.trim().slice(0, 200), note: d.note.trim() || null };
    if (tx) await update.mutateAsync({ id: tx.id, ...row });
    else await insert.mutateAsync(row);
    toast.success(d.kind === "expense" ? "Expense saved" : "Income saved");
    onClose();
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={tx ? "Edit transaction" : d.kind === "expense" ? "Add expense" : "Add income"}
      footer={
        <>
          {tx ? (
            <Button variant="ghost" className="mr-auto text-danger" onClick={async () => { if (await confirm({ title: "Delete this transaction?" })) { await remove.mutateAsync(tx.id); onClose(); } }}>
              <Trash2 className="h-4 w-4" /> Delete
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="tx-form" loading={insert.isPending || update.isPending}>Save</Button>
        </>
      }
    >
      <form id="tx-form" onSubmit={submit} className="space-y-4">
        <Segmented label="Type" value={d.kind} onChange={(v) => setD({ ...d, kind: v, category_id: "" })} options={[{ value: "expense", label: "Expense" }, { value: "income", label: "Income" }]} />
        <div className="grid grid-cols-2 gap-3">
          <TextField label={`Amount (${profile.currency})`} inputMode="decimal" value={d.amount} onChange={(e) => setD({ ...d, amount: e.target.value })} placeholder="0.00" autoFocus />
          <TextField label="Date" type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} />
        </div>
        <TextField label="Description" value={d.description} onChange={(e) => setD({ ...d, description: e.target.value })} maxLength={200} placeholder={d.kind === "expense" ? "e.g. Lunch with friends" : "e.g. Pocket money"} />
        <Field label="Category">
          <Select value={d.category_id} onChange={(e) => setD({ ...d, category_id: e.target.value })}>
            <option value="">Uncategorised</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Note" optional>
          <Textarea value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} rows={2} maxLength={1000} />
        </Field>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      </form>
    </Dialog>
  );
}

export function GoalDialog({ open, onClose, goal }: { open: boolean; onClose: () => void; goal?: SavingsGoal | null }) {
  const { profile } = useProfile();
  const confirm = useConfirm();
  const { insert, update, remove } = useTable<SavingsGoal>("savings_goals", ["savings_contributions"]);
  const [d, setD] = useState({ name: "", target: "", date: "", notes: "", color: "sage", archived: false });
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open) setD({ name: goal?.name ?? "", target: goal ? minorToDecimalString(goal.target_minor, profile.currency) : "", date: goal?.target_date ?? "", notes: goal?.notes ?? "", color: goal?.color ?? "sage", archived: goal?.archived ?? false });
    setError(null);
  }, [open, goal, profile.currency]);
  async function save() {
    const target = parseMoneyToMinor(d.target, profile.currency);
    if (!d.name.trim() || !target) return setError("Name and a target amount are required");
    const row = { name: d.name.trim().slice(0, 80), target_minor: target, target_date: d.date || null, notes: d.notes.trim() || null, color: d.color, archived: d.archived };
    if (goal) await update.mutateAsync({ id: goal.id, ...row });
    else await insert.mutateAsync(row);
    onClose();
  }
  return (
    <Dialog open={open} onClose={onClose} title={goal ? "Edit savings goal" : "New savings goal"}
      footer={<>
        {goal ? <Button variant="ghost" className="mr-auto text-danger" onClick={async () => { if (await confirm({ title: `Delete ${goal.name}?`, message: "Its contribution history is deleted too." })) { await remove.mutateAsync(goal.id); onClose(); } }}><Trash2 className="h-4 w-4" /></Button> : null}
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={save}>Save</Button>
      </>}>
      <div className="space-y-4">
        <TextField label="Goal" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="e.g. New laptop" maxLength={80} autoFocus />
        <div className="grid grid-cols-2 gap-3">
          <TextField label={`Target (${profile.currency})`} inputMode="decimal" value={d.target} onChange={(e) => setD({ ...d, target: e.target.value })} />
          <TextField label="Target date" type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} optional />
        </div>
        <Field label="Notes" optional><Textarea value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} rows={2} maxLength={1000} /></Field>
        <TonePicker value={d.color} onChange={(v) => setD({ ...d, color: v })} />
        {goal ? <Switch checked={d.archived} onChange={(v) => setD({ ...d, archived: v })} label="Archived" description="Hide from the piggy bank but keep history." /> : null}
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      </div>
    </Dialog>
  );
}

export function ContributionDialog({ open, onClose, goal }: { open: boolean; onClose: () => void; goal: SavingsGoal | null }) {
  const { profile } = useProfile();
  const { today } = useNow();
  const { insert } = useTable<SavingsContribution>("savings_contributions");
  const toast = useToast();
  const [d, setD] = useState({ kind: "deposit" as "deposit" | "withdraw", amount: "", date: today, note: "" });
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open) setD({ kind: "deposit", amount: "", date: today, note: "" });
    setError(null);
  }, [open, today]);
  return (
    <Dialog open={open} onClose={onClose} title={goal ? `Piggy bank · ${goal.name}` : ""} size="sm"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" loading={insert.isPending} onClick={async () => {
        const minor = parseMoneyToMinor(d.amount, profile.currency);
        if (!goal || !minor) return setError("Enter a valid amount");
        await insert.mutateAsync({ goal_id: goal.id, amount_minor: d.kind === "deposit" ? minor : -minor, contributed_on: d.date, note: d.note.trim() || null });
        toast.success(d.kind === "deposit" ? "Added to savings" : "Withdrawal recorded");
        onClose();
      }}>Save</Button></>}>
      <div className="space-y-4">
        <Segmented label="Type" value={d.kind} onChange={(v) => setD({ ...d, kind: v })} options={[{ value: "deposit", label: "Add money" }, { value: "withdraw", label: "Take out" }]} />
        <TextField label={`Amount (${profile.currency})`} inputMode="decimal" value={d.amount} onChange={(e) => setD({ ...d, amount: e.target.value })} autoFocus />
        <TextField label="Date" type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} />
        <TextField label="Note" value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} optional maxLength={300} />
        <p className="text-[12.5px] text-muted">Savings are tracked separately and never counted as expenses.</p>
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      </div>
    </Dialog>
  );
}

export function BillDialog({ open, onClose, bill }: { open: boolean; onClose: () => void; bill?: RecurringBill | null }) {
  const { profile } = useProfile();
  const confirm = useConfirm();
  const { insert, update, remove } = useTable<RecurringBill>("recurring_bills");
  const { data: categories = [] } = useFinanceCategories();
  const [d, setD] = useState({ name: "", amount: "", day: "1", category_id: "", remind: "3", active: true });
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open) setD({ name: bill?.name ?? "", amount: bill ? minorToDecimalString(bill.amount_minor, profile.currency) : "", day: String(bill?.due_day ?? 1), category_id: bill?.category_id ?? "", remind: String(bill?.reminder_days_before ?? 3), active: bill?.active ?? true });
    setError(null);
  }, [open, bill, profile.currency]);
  return (
    <Dialog open={open} onClose={onClose} title={bill ? "Edit bill" : "New recurring bill"}
      footer={<>
        {bill ? <Button variant="ghost" className="mr-auto text-danger" onClick={async () => { if (await confirm({ title: `Delete ${bill.name}?` })) { await remove.mutateAsync(bill.id); onClose(); } }}><Trash2 className="h-4 w-4" /></Button> : null}
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="primary" onClick={async () => {
          const minor = parseMoneyToMinor(d.amount, profile.currency);
          const day = Math.round(Number(d.day));
          if (!d.name.trim() || !minor) return setError("Name and amount are required");
          if (!(day >= 1 && day <= 31)) return setError("Due day must be 1–31");
          const row = { name: d.name.trim().slice(0, 80), amount_minor: minor, due_day: day, category_id: d.category_id || null, reminder_days_before: Math.max(0, Math.min(30, Number(d.remind) || 0)), active: d.active };
          if (bill) await update.mutateAsync({ id: bill.id, ...row });
          else await insert.mutateAsync(row);
          onClose();
        }}>Save</Button>
      </>}>
      <div className="space-y-4">
        <TextField label="Bill" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} placeholder="e.g. Phone recharge" maxLength={80} autoFocus />
        <div className="grid grid-cols-2 gap-3">
          <TextField label={`Amount (${profile.currency})`} inputMode="decimal" value={d.amount} onChange={(e) => setD({ ...d, amount: e.target.value })} />
          <TextField label="Due day of month" type="number" min={1} max={31} value={d.day} onChange={(e) => setD({ ...d, day: e.target.value })} hint="Short months use their last day" />
        </div>
        <Field label="Category">
          <Select value={d.category_id} onChange={(e) => setD({ ...d, category_id: e.target.value })}>
            <option value="">Uncategorised</option>
            {categories.filter((c) => c.kind === "expense").map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <TextField label="Remind me (days before)" type="number" min={0} max={30} value={d.remind} onChange={(e) => setD({ ...d, remind: e.target.value })} />
        <Switch checked={d.active} onChange={(v) => setD({ ...d, active: v })} label="Active" />
        {error ? <p role="alert" className="text-sm text-danger">{error}</p> : null}
      </div>
    </Dialog>
  );
}

export function CategoryDialog({ open, onClose, category, count }: { open: boolean; onClose: () => void; category?: FinanceCategory | null; count: number }) {
  const { profile } = useProfile();
  const confirm = useConfirm();
  const { insert, update, remove } = useTable<FinanceCategory>("finance_categories", ["finance_transactions"]);
  const [d, setD] = useState({ name: "", kind: "expense" as "expense" | "income", color: "peach", budget: "" });
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (open) setD({ name: category?.name ?? "", kind: category?.kind ?? "expense", color: category?.color ?? "peach", budget: category?.monthly_budget_minor ? minorToDecimalString(category.monthly_budget_minor, profile.currency) : "" });
  }, [open, category, profile.currency]);
  return (
    <Dialog open={open} onClose={onClose} title={category ? "Edit category" : "New category"} size="sm"
      footer={<>
        {category ? <Button variant="ghost" className="mr-auto text-danger" onClick={async () => { if (await confirm({ title: `Delete ${category.name}?`, message: "Transactions keep their amounts and become uncategorised." })) { await remove.mutateAsync(category.id); onClose(); } }}><Trash2 className="h-4 w-4" /></Button> : null}
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={!d.name.trim()} onClick={async () => {
          const row = { name: d.name.trim().slice(0, 60), kind: d.kind, color: d.color, monthly_budget_minor: d.kind === "expense" && d.budget ? parseMoneyToMinor(d.budget, profile.currency) : null };
          if (category) await update.mutateAsync({ id: category.id, ...row });
          else await insert.mutateAsync({ ...row, position: count });
          onClose();
        }}>Save</Button>
      </>}>
      <div className="space-y-4">
        <Segmented label="Kind" value={d.kind} onChange={(v) => setD({ ...d, kind: v })} options={[{ value: "expense", label: "Expense" }, { value: "income", label: "Income" }]} />
        <TextField label="Name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} maxLength={60} autoFocus />
        {d.kind === "expense" ? <TextField label={`Monthly budget (${profile.currency})`} inputMode="decimal" value={d.budget} onChange={(e) => setD({ ...d, budget: e.target.value })} optional /> : null}
        <TonePicker value={d.color} onChange={(v) => setD({ ...d, color: v })} />
      </div>
    </Dialog>
  );
}
