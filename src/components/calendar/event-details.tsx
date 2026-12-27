"use client";

import Link from "next/link";
import { useState } from "react";
import { BookOpen, CalendarCheck2, CheckCircle2, Copy, ExternalLink, GraduationCap, ListChecks, MapPin, Pencil, Repeat, Trash2, XCircle } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { useTable } from "@/lib/data/hooks";
import { fmt, formatTime } from "@/lib/format";
import { minutesToTime } from "@/lib/calculations/dates";
import { toneClass } from "@/config/branding";
import { cn, isHttpUrl } from "@/lib/utils";
import type { CalendarEvent } from "@/types/db";
import type { CalItem } from "./use-calendar-items";

export function itemTimeLabel(item: CalItem): string {
  if (item.allDay) return item.spanStart && item.spanEnd && item.spanStart !== item.spanEnd ? `${fmt.short(item.spanStart)} – ${fmt.short(item.spanEnd)}` : "All day";
  if (item.startMin === null) return "";
  return `${formatTime(minutesToTime(item.startMin))} – ${formatTime(minutesToTime(item.endMin ?? item.startMin))}`;
}

const KIND_META = {
  event: { label: "Event", icon: CalendarCheck2 },
  class: { label: "Class from your timetable", icon: GraduationCap },
  assignment: { label: "Assignment deadline", icon: BookOpen },
  task: { label: "Task", icon: ListChecks },
} as const;

export function EventDetailsDialog({ item, onClose, onEdit }: { item: CalItem | null; onClose: () => void; onEdit: (ev: CalendarEvent) => void }) {
  const { insert, update, remove } = useTable<CalendarEvent>("calendar_events");
  const confirm = useConfirm();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const ev = item?.event;
  const meta = item ? KIND_META[item.kind] : KIND_META.event;

  async function run(fn: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await fn();
      toast.success(message);
      onClose();
    } finally {
      setBusy(false);
    }
  }

  async function onDelete() {
    if (!ev || !item) return;
    if (ev.recurrence_freq !== "none" && item.occurrence) {
      const onlyThis = await confirm({
        title: "Delete a repeating event",
        message: "Delete only this occurrence? Choose Cancel, then use “Delete series” to remove every occurrence.",
        confirmLabel: `Delete ${fmt.short(item.occurrence)} only`,
      });
      if (onlyThis) {
        await run(() => update.mutateAsync({ id: ev.id, recurrence_exdates: [...(ev.recurrence_exdates ?? []), item.occurrence!] }), "Occurrence deleted");
      }
      return;
    }
    if (await confirm({ title: `Delete “${ev.title}”?` })) await run(() => remove.mutateAsync(ev.id), "Event deleted");
  }

  async function onDeleteSeries() {
    if (!ev) return;
    if (await confirm({ title: "Delete the whole series?", message: "Every occurrence of this event will be deleted." })) {
      await run(() => remove.mutateAsync(ev.id), "Series deleted");
    }
  }

  return (
    <Dialog open={!!item} onClose={onClose} title={item?.title ?? ""} description={item ? fmt.full(item.date) : undefined} size="md">
      {item ? (
        <div className="space-y-4">
          <div className={cn("flex items-center gap-3 rounded-2xl bg-[var(--tone-bg)] px-4 py-3", toneClass(item.tone))}>
            <meta.icon className="h-5 w-5 text-[var(--tone-ink)]" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">{itemTimeLabel(item)}</p>
              <p className="text-[12.5px] text-muted">{meta.label}</p>
            </div>
            {item.status === "cancelled" ? <span className="rounded-full bg-white/70 px-2 py-0.5 text-[12px] font-semibold text-danger">Cancelled</span> : null}
            {item.status === "completed" || item.status === "done" ? (
              <span className="rounded-full bg-white/70 px-2 py-0.5 text-[12px] font-semibold text-sage-strong">Done</span>
            ) : null}
          </div>
          {item.location ? (
            <p className="flex items-center gap-2 text-sm">
              <MapPin className="h-4 w-4 text-muted" /> {item.location}
            </p>
          ) : null}
          {item.subtitle ? <p className="text-sm text-muted">{item.subtitle}</p> : null}
          {ev?.recurrence_freq && ev.recurrence_freq !== "none" ? (
            <p className="flex items-center gap-2 text-sm text-muted">
              <Repeat className="h-4 w-4" /> Repeats {ev.recurrence_interval > 1 ? `every ${ev.recurrence_interval} ` : ""}
              {ev.recurrence_freq === "daily" ? "daily" : ev.recurrence_freq === "weekly" ? "weekly" : ev.recurrence_freq === "monthly" ? "monthly" : "yearly"}
              {ev.recurrence_until ? ` until ${fmt.shortYear(ev.recurrence_until)}` : ""}
            </p>
          ) : null}
          {ev?.url && isHttpUrl(ev.url) ? (
            <a href={ev.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm font-semibold text-lavender-strong underline underline-offset-4">
              <ExternalLink className="h-4 w-4" /> Open link
            </a>
          ) : null}
          {ev?.description ? <p className="whitespace-pre-wrap text-sm leading-relaxed">{ev.description}</p> : null}

          {ev ? (
            <div className="flex flex-wrap gap-2 border-t border-line pt-4">
              <Button size="sm" variant="primary" onClick={() => onEdit(ev)}>
                <Pencil className="h-4 w-4" /> Edit
              </Button>
              <Button
                size="sm"
                loading={busy}
                onClick={() =>
                  run(() => update.mutateAsync({ id: ev.id, status: ev.status === "completed" ? "confirmed" : "completed" }), ev.status === "completed" ? "Marked as scheduled" : "Marked complete")
                }
              >
                <CheckCircle2 className="h-4 w-4" /> {ev.status === "completed" ? "Reopen" : "Complete"}
              </Button>
              <Button
                size="sm"
                onClick={() =>
                  run(() => update.mutateAsync({ id: ev.id, status: ev.status === "cancelled" ? "confirmed" : "cancelled" }), ev.status === "cancelled" ? "Event restored" : "Event cancelled")
                }
              >
                <XCircle className="h-4 w-4" /> {ev.status === "cancelled" ? "Restore" : "Cancel event"}
              </Button>
              <Button
                size="sm"
                onClick={() =>
                  run(() => {
                    // eslint-disable-next-line @typescript-eslint/no-unused-vars
                    const { id, user_id, created_at, ...copy } = ev;
                    return insert.mutateAsync({ ...copy, title: `${ev.title} (copy)` });
                  }, "Event duplicated")
                }
              >
                <Copy className="h-4 w-4" /> Duplicate
              </Button>
              <Button size="sm" variant="ghost" className="text-danger" onClick={onDelete}>
                <Trash2 className="h-4 w-4" /> Delete
              </Button>
              {ev.recurrence_freq !== "none" ? (
                <Button size="sm" variant="ghost" className="text-danger" onClick={onDeleteSeries}>
                  Delete series
                </Button>
              ) : null}
            </div>
          ) : item.href ? (
            <div className="border-t border-line pt-4">
              <Link href={item.href} onClick={onClose} className="inline-flex items-center gap-2 rounded-xl bg-sidebar px-4 py-2.5 text-sm font-semibold text-white">
                {item.kind === "task" ? "Open task" : item.kind === "class" ? "Open in College (mark attendance)" : "Open assignment"}
              </Link>
              <p className="mt-2 text-[12.5px] text-muted">This item is linked from {item.kind === "task" ? "Tasks" : "College"} and is edited there, so it is never duplicated.</p>
            </div>
          ) : null}
        </div>
      ) : null}
    </Dialog>
  );
}
