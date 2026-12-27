"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea, TextField, Switch } from "@/components/ui/field";
import { TonePicker, WeekdayPicker } from "@/components/ui/tone-picker";
import { useToast } from "@/components/ui/toast";
import { useNow, useRows, useTable } from "@/lib/data/hooks";
import { useProfile } from "@/lib/data/profile";
import { dateKeyInZone, minutesOfDay, minutesToTime, timeInZone, weekdayOf, zonedToInstant } from "@/lib/calculations/dates";
import { untilFromCount } from "@/lib/calculations/recurrence";
import { REMINDER_OPTIONS, toNullableInt } from "@/lib/options";
import { isHttpUrl } from "@/lib/utils";
import type { CalendarCategory, CalendarEvent, EventFreq } from "@/types/db";

interface Draft {
  title: string;
  category_id: string;
  all_day: boolean;
  start_date: string;
  start_time: string;
  end_date: string;
  end_time: string;
  location: string;
  url: string;
  description: string;
  color: string;
  status: CalendarEvent["status"];
  freq: EventFreq;
  interval: number;
  weekdays: number[];
  ends: "never" | "on" | "after";
  until: string;
  count: number;
  reminder: string;
}

export interface EventDefaults {
  date?: string;
  startMin?: number;
  endMin?: number;
  allDay?: boolean;
  categoryId?: string;
  title?: string;
}

function initialDraft(ev: CalendarEvent | null | undefined, defaults: EventDefaults | undefined, tz: string, today: string): Draft {
  if (ev) {
    const s = new Date(ev.start_at);
    const e = new Date(ev.end_at);
    return {
      title: ev.title,
      category_id: ev.category_id ?? "",
      all_day: ev.all_day,
      start_date: dateKeyInZone(s, tz),
      start_time: timeInZone(s, tz),
      end_date: dateKeyInZone(e, tz),
      end_time: timeInZone(e, tz),
      location: ev.location ?? "",
      url: ev.url ?? "",
      description: ev.description ?? "",
      color: ev.color ?? "",
      status: ev.status,
      freq: ev.recurrence_freq,
      interval: ev.recurrence_interval,
      weekdays: ev.recurrence_weekdays ?? [],
      ends: ev.recurrence_until ? "on" : "never",
      until: ev.recurrence_until ?? "",
      count: 10,
      reminder: ev.reminder_minutes_before == null ? "" : String(ev.reminder_minutes_before),
    };
  }
  const date = defaults?.date ?? today;
  const startMin = defaults?.startMin ?? 9 * 60;
  const endMin = defaults?.endMin ?? Math.min(24 * 60 - 1, startMin + 60);
  return {
    title: defaults?.title ?? "",
    category_id: defaults?.categoryId ?? "",
    all_day: defaults?.allDay ?? false,
    start_date: date,
    start_time: minutesToTime(startMin),
    end_date: date,
    end_time: minutesToTime(endMin),
    location: "",
    url: "",
    description: "",
    color: "",
    status: "confirmed",
    freq: "none",
    interval: 1,
    weekdays: [weekdayOf(date)],
    ends: "never",
    until: "",
    count: 10,
    reminder: "",
  };
}

export function EventFormDialog({
  open,
  onClose,
  event,
  defaults,
}: {
  open: boolean;
  onClose: () => void;
  event?: CalendarEvent | null;
  defaults?: EventDefaults;
}) {
  const { profile } = useProfile();
  const { today, tz } = useNow();
  const toast = useToast();
  const { insert, update } = useTable<CalendarEvent>("calendar_events");
  const { data: categories = [] } = useRows<CalendarCategory[]>(["calendar_categories"], (sb) => sb.from("calendar_categories").select("*").order("position"));
  const [d, setD] = useState<Draft>(() => initialDraft(event, defaults, tz, today));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setD(initialDraft(event, defaults, tz, today));
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event?.id]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!d.title.trim()) return setError("Add a title");
    if (d.url && !isHttpUrl(d.url)) return setError("The link must start with http:// or https://");
    const start = zonedToInstant(d.start_date, d.all_day ? "00:00" : d.start_time, tz);
    const end = zonedToInstant(d.end_date || d.start_date, d.all_day ? "23:59" : d.end_time, tz);
    if (end.getTime() < start.getTime()) return setError("The event ends before it starts");
    if (d.freq === "weekly" && d.weekdays.length === 0) return setError("Pick at least one weekday");

    let until: string | null = null;
    if (d.freq !== "none") {
      if (d.ends === "on") until = d.until || null;
      if (d.ends === "after") until = untilFromCount(d.start_date, { freq: d.freq, interval: d.interval, weekdays: d.weekdays }, d.count);
      if (until && until < d.start_date) return setError("The repeat end date is before the start");
    }

    const row: Partial<CalendarEvent> = {
      title: d.title.trim().slice(0, 200),
      category_id: d.category_id || null,
      all_day: d.all_day,
      start_at: start.toISOString(),
      end_at: end.toISOString(),
      location: d.location.trim() || null,
      url: d.url.trim() || null,
      description: d.description.trim() || null,
      color: d.color || null,
      status: d.status,
      recurrence_freq: d.freq,
      recurrence_interval: Math.max(1, Math.min(365, Number(d.interval) || 1)),
      recurrence_weekdays: d.freq === "weekly" ? d.weekdays : [],
      recurrence_until: until,
      reminder_minutes_before: toNullableInt(d.reminder),
    };
    if (event) {
      await update.mutateAsync({ id: event.id, ...row });
      toast.success("Event updated");
    } else {
      await insert.mutateAsync(row);
      toast.success("Event added");
    }
    onClose();
  }

  // Keep end after start when the start moves.
  function setStartTime(v: string) {
    const dur = minutesOfDay(d.end_time) - minutesOfDay(d.start_time);
    setD((x) => ({ ...x, start_time: v, end_time: d.start_date === d.end_date && dur > 0 ? minutesToTime(minutesOfDay(v) + dur) : x.end_time }));
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={event ? "Edit event" : "New event"}
      description={event && event.recurrence_freq !== "none" ? "Changes apply to every occurrence in this series." : undefined}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="event-form" variant="primary" loading={insert.isPending || update.isPending}>
            {event ? "Save changes" : "Add event"}
          </Button>
        </>
      }
    >
      <form id="event-form" onSubmit={submit} className="space-y-4">
        <TextField label="Title" value={d.title} onChange={(e) => set("title", e.target.value)} required autoFocus maxLength={200} placeholder="Event name" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Calendar">
            <Select value={d.category_id} onChange={(e) => set("category_id", e.target.value)}>
              <option value="">No calendar</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status">
            <Select value={d.status} onChange={(e) => set("status", e.target.value as Draft["status"])}>
              <option value="confirmed">Scheduled</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </Field>
        </div>
        <Switch checked={d.all_day} onChange={(v) => set("all_day", v)} label="All day" />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <Field label="Starts">
              <Input
                type="date"
                value={d.start_date}
                onChange={(e) => setD((x) => ({ ...x, start_date: e.target.value, end_date: x.end_date < e.target.value ? e.target.value : x.end_date }))}
                required
              />
            </Field>
            {!d.all_day ? (
              <Field label="Time">
                <Input type="time" value={d.start_time} onChange={(e) => setStartTime(e.target.value)} className="w-[120px]" required />
              </Field>
            ) : null}
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <Field label="Ends">
              <Input type="date" value={d.end_date} min={d.start_date} onChange={(e) => set("end_date", e.target.value)} required />
            </Field>
            {!d.all_day ? (
              <Field label="Time">
                <Input type="time" value={d.end_time} onChange={(e) => set("end_time", e.target.value)} className="w-[120px]" required />
              </Field>
            ) : null}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Location" value={d.location} onChange={(e) => set("location", e.target.value)} optional maxLength={200} />
          <TextField label="Link" type="url" value={d.url} onChange={(e) => set("url", e.target.value)} optional placeholder="https://" maxLength={2000} />
        </div>
        <Field label="Notes" optional>
          <Textarea value={d.description} onChange={(e) => set("description", e.target.value)} rows={2} maxLength={10000} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Repeat">
            <Select value={d.freq} onChange={(e) => set("freq", e.target.value as EventFreq)}>
              <option value="none">Does not repeat</option>
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly (same date)</option>
              <option value="yearly">Yearly</option>
            </Select>
          </Field>
          <Field label="Reminder">
            <Select value={d.reminder} onChange={(e) => set("reminder", e.target.value)}>
              {REMINDER_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {d.freq !== "none" ? (
          <div className="space-y-3 rounded-2xl bg-surface-soft p-4">
            {d.freq === "weekly" ? <WeekdayPicker value={d.weekdays} onChange={(v) => set("weekdays", v)} weekStart={profile.week_start} label="On" /> : null}
            <div className="grid gap-3 sm:grid-cols-3">
              <TextField label="Every" type="number" min={1} max={365} value={d.interval} onChange={(e) => set("interval", Number(e.target.value))}
                hint={d.freq === "daily" ? "days" : d.freq === "weekly" ? "weeks" : d.freq === "monthly" ? "months" : "years"} />
              <Field label="Ends">
                <Select value={d.ends} onChange={(e) => set("ends", e.target.value as Draft["ends"])}>
                  <option value="never">Never</option>
                  <option value="on">On a date</option>
                  <option value="after">After a number of times</option>
                </Select>
              </Field>
              {d.ends === "on" ? <TextField label="End date" type="date" value={d.until} min={d.start_date} onChange={(e) => set("until", e.target.value)} /> : null}
              {d.ends === "after" ? <TextField label="Occurrences" type="number" min={1} max={1000} value={d.count} onChange={(e) => set("count", Number(e.target.value))} /> : null}
            </div>
          </div>
        ) : null}
        <TonePicker value={d.color || categories.find((c) => c.id === d.category_id)?.color || ""} onChange={(v) => set("color", v)} label="Colour (overrides calendar colour)" />
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}
