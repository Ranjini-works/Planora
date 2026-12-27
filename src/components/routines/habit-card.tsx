"use client";

import { useEffect, useState } from "react";
import { Check, Minus, Plus } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { habitIcon } from "@/config/habit-icons";
import { toneClass } from "@/config/branding";
import { addDays, type DateKey } from "@/lib/calculations/dates";
import { currentStreak, dayState, isLogComplete, isScheduled } from "@/lib/calculations/habits";
import { fmt, plural } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Habit, HabitLog } from "@/types/db";
import { useHabitLogActions } from "./use-habits";

/** Image 5 style habit tile: icon, one-tap check, streak and last-7-days dots. */
export function HabitCard({ habit, logs, today, onOpen }: { habit: Habit; logs: Map<DateKey, HabitLog> | undefined; today: DateKey; onOpen?: () => void }) {
  const { toggle } = useHabitLogActions();
  const [qtyOpen, setQtyOpen] = useState(false);
  const map: Map<DateKey, HabitLog> = logs ?? new Map();
  const log = map.get(today);
  const done = isLogComplete(habit, log);
  const streak = currentStreak(habit, map, today);
  const Icon = habitIcon(habit.icon);
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const isQty = habit.target_type === "quantity" && habit.target_value;

  return (
    <div className={cn("lift card-soft relative flex min-h-[150px] flex-col p-4", toneClass(habit.color), done && "ring-2 ring-[var(--tone-ink)]/40")}>
      <div className="flex items-start justify-between gap-2">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/70 text-[var(--tone-ink)]">
          <Icon className="h-5 w-5" />
        </span>
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={`${done ? "Undo" : "Complete"} ${habit.name} for today`}
          onClick={() => (isQty && !done ? setQtyOpen(true) : toggle(habit, today, log))}
          className={cn(
            "press grid h-8 w-8 place-items-center rounded-full border-2 transition-all",
            done ? "border-[var(--tone-ink)] bg-[var(--tone-ink)] text-white" : "border-white bg-white/80 text-transparent hover:text-[var(--tone-ink)]",
          )}
        >
          <Check className={cn("h-4 w-4", done && "animate-pop")} strokeWidth={3} />
        </button>
      </div>
      <button type="button" onClick={onOpen ?? (() => isQty && setQtyOpen(true))} className="mt-3 text-left">
        <p className="text-[15.5px] leading-snug font-semibold">{habit.name}</p>
        {isQty ? (
          <p className="mt-0.5 text-[12.5px] text-muted">
            {log?.value ?? 0} / {habit.target_value} {habit.unit ?? ""}
          </p>
        ) : habit.preferred_time ? (
          <p className="mt-0.5 text-[12.5px] text-muted">{habit.preferred_time.slice(0, 5)}</p>
        ) : null}
      </button>
      <div className="mt-auto flex items-end justify-between pt-3">
        <span className="text-[12px] font-medium text-muted">{plural(streak, "day")} streak</span>
        <span className="flex gap-1" aria-label="Last 7 days">
          {last7.map((d) => {
            const st = dayState(habit, map.get(d), d, today);
            return (
              <span
                key={d}
                title={`${fmt.short(d)}: ${st}`}
                className={cn(
                  "h-1.5 w-1.5 rounded-full",
                  st === "done" ? "bg-[var(--tone-ink)]" : st === "partial" ? "bg-[var(--tone-ink)]/50" : isScheduled(habit, d) ? "bg-black/15" : "bg-black/[0.06]",
                )}
              />
            );
          })}
        </span>
      </div>
      <HabitDayDialog open={qtyOpen} onClose={() => setQtyOpen(false)} habit={habit} date={today} log={log} />
    </div>
  );
}

/** Set value / done state / note for one habit on one date (also used for backfilling). */
export function HabitDayDialog({ open, onClose, habit, date, log }: { open: boolean; onClose: () => void; habit: Habit; date: DateKey; log: HabitLog | undefined }) {
  const { setLog } = useHabitLogActions();
  const isQty = habit.target_type === "quantity" && !!habit.target_value;
  const [value, setValue] = useState(String(log?.value ?? (isQty ? 0 : 1)));
  const [note, setNote] = useState(log?.note ?? "");
  const [done, setDone] = useState(!!log?.completed);

  useEffect(() => {
    if (open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setValue(String(log?.value ?? (isQty ? 0 : 1)));
      setNote(log?.note ?? "");
      setDone(log ? log.completed : true);
    }
  }, [open, log, isQty]);

  const num = Math.max(0, Number(value) || 0);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={habit.name}
      description={fmt.full(date)}
      size="sm"
      footer={
        <>
          {log ? (
            <Button
              variant="ghost"
              className="mr-auto text-danger"
              onClick={async () => {
                await setLog(habit, date, null);
                onClose();
              }}
            >
              Clear day
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={async () => {
              await setLog(habit, date, {
                value: isQty ? num : done ? 1 : 0,
                completed: isQty ? num >= (habit.target_value ?? 1) : done,
                note: note.trim().slice(0, 500) || null,
              });
              onClose();
            }}
          >
            Save
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {isQty ? (
          <Field label={`Amount (${habit.unit ?? "units"}) · target ${habit.target_value}`}>
            <div className="flex items-center gap-2">
              <Button size="icon" aria-label="Decrease" onClick={() => setValue(String(Math.max(0, num - 1)))}>
                <Minus className="h-4 w-4" />
              </Button>
              <Input type="number" min={0} step="any" value={value} onChange={(e) => setValue(e.target.value)} className="text-center text-lg font-semibold" />
              <Button size="icon" aria-label="Increase" onClick={() => setValue(String(num + 1))}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <Button size="sm" variant="soft" className={cn("mt-2", toneClass(habit.color))} onClick={() => setValue(String(habit.target_value))}>
              Set to target
            </Button>
          </Field>
        ) : (
          <div className="flex gap-2">
            <Button variant={done ? "primary" : "secondary"} onClick={() => setDone(true)} className="flex-1">
              Done
            </Button>
            <Button variant={!done ? "primary" : "secondary"} onClick={() => setDone(false)} className="flex-1">
              Not done
            </Button>
          </div>
        )}
        <Field label="Note" optional>
          <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} placeholder="How did it go?" />
        </Field>
      </div>
    </Dialog>
  );
}
