"use client";

import { useMemo } from "react";
import { useRows } from "@/lib/data/hooks";
import {
  addDays,
  dateKeyInZone,
  eachDay,
  minutesOfDay,
  timeInZone,
  weekdayOf,
  zonedDayBounds,
  zonedToInstant,
  type DateKey,
} from "@/lib/calculations/dates";
import { expandOccurrences } from "@/lib/calculations/recurrence";
import type {
  Assignment,
  CalendarCategory,
  CalendarEvent,
  CollegeSubject,
  CollegeTerm,
  Task,
  TimetableSlot,
} from "@/types/db";

export type CalItemKind = "event" | "class" | "assignment" | "task";

export interface CalItem {
  key: string;
  kind: CalItemKind;
  id: string;
  title: string;
  date: DateKey;
  /** Minutes from local midnight; null for all-day items */
  startMin: number | null;
  endMin: number | null;
  allDay: boolean;
  tone: string;
  location?: string | null;
  subtitle?: string | null;
  categoryId?: string | null;
  status?: string;
  event?: CalendarEvent;
  occurrence?: DateKey;
  /** Full span of the occurrence (for multi-day events) */
  spanStart?: DateKey;
  spanEnd?: DateKey;
  href?: string;
}

export interface LinkedToggles {
  classes: boolean;
  assignments: boolean;
  tasks: boolean;
}

/** Loads every source for [from, to] and expands recurring events and timetable slots into dated items. */
export function useCalendarItems(from: DateKey, to: DateKey, tz: string, linked: LinkedToggles) {
  const rangeStart = zonedDayBounds(from, tz).start.toISOString();
  const rangeEnd = zonedDayBounds(to, tz).end.toISOString();

  const categoriesQ = useRows<CalendarCategory[]>(["calendar_categories"], (sb) => sb.from("calendar_categories").select("*").order("position"));
  const eventsQ = useRows<CalendarEvent[]>(["calendar_events", from, to], (sb) =>
    sb
      .from("calendar_events")
      .select("*")
      .or(`and(start_at.lte.${rangeEnd},end_at.gte.${rangeStart}),recurrence_freq.neq.none`)
      .order("start_at")
      .limit(3000),
  );
  const termsQ = useRows<CollegeTerm[]>(["college_terms"], (sb) => sb.from("college_terms").select("*").order("start_date"), { enabled: linked.classes });
  const subjectsQ = useRows<CollegeSubject[]>(["college_subjects"], (sb) => sb.from("college_subjects").select("*").order("name"), {
    enabled: linked.classes || linked.assignments,
  });
  const slotsQ = useRows<TimetableSlot[]>(["timetable_slots"], (sb) => sb.from("timetable_slots").select("*"), { enabled: linked.classes });
  const cancelledQ = useRows<{ subject_id: string; session_date: string; start_time: string }[]>(
    ["attendance_records", "cancelled", from, to],
    (sb) => sb.from("attendance_records").select("subject_id,session_date,start_time").eq("status", "cancelled").gte("session_date", from).lte("session_date", to),
    { enabled: linked.classes },
  );
  const assignmentsQ = useRows<Assignment[]>(
    ["assignments", "range", from, to],
    (sb) => sb.from("assignments").select("*").gte("due_at", rangeStart).lt("due_at", rangeEnd),
    { enabled: linked.assignments },
  );
  const tasksQ = useRows<Task[]>(
    ["tasks", "range", from, to],
    (sb) => sb.from("tasks").select("*").is("parent_id", null).gte("due_date", from).lte("due_date", to).neq("status", "archived"),
    { enabled: linked.tasks },
  );

  const categories = useMemo(() => categoriesQ.data ?? [], [categoriesQ.data]);

  const items = useMemo(() => {
    const out: CalItem[] = [];
    const catById = new Map(categories.map((c) => [c.id, c]));
    const hidden = new Set(categories.filter((c) => !c.is_visible).map((c) => c.id));

    for (const ev of eventsQ.data ?? []) {
      if (ev.category_id && hidden.has(ev.category_id)) continue;
      const start = new Date(ev.start_at);
      const end = new Date(ev.end_at);
      const startKey = dateKeyInZone(start, tz);
      const startTime = timeInZone(start, tz);
      const durationMs = Math.max(0, end.getTime() - start.getTime());
      const tone = ev.color || catById.get(ev.category_id ?? "")?.color || "lavender";
      const spanDays = Math.max(0, Math.round((zonedDayBounds(dateKeyInZone(end, tz), tz).start.getTime() - zonedDayBounds(startKey, tz).start.getTime()) / 86_400_000));
      // Expand from earlier so multi-day occurrences starting before the range still show.
      const occurrences = expandOccurrences(
        startKey,
        { freq: ev.recurrence_freq, interval: ev.recurrence_interval, weekdays: ev.recurrence_weekdays, until: ev.recurrence_until, exdates: ev.recurrence_exdates ?? [] },
        addDays(from, -spanDays),
        to,
      );
      for (const occ of occurrences) {
        const occStart = zonedToInstant(occ, startTime, tz);
        const occEnd = new Date(occStart.getTime() + durationMs);
        const lastKey = dateKeyInZone(new Date(occEnd.getTime() - (ev.all_day ? 0 : 1)), tz);
        const days = eachDay(occ, lastKey < occ ? occ : lastKey);
        for (const day of days) {
          if (day < from || day > to) continue;
          let startMin: number | null = null;
          let endMin: number | null = null;
          if (!ev.all_day) {
            startMin = day === occ ? minutesOfDay(startTime) : 0;
            endMin = day === lastKey ? minutesOfDay(timeInZone(occEnd, tz)) || 24 * 60 : 24 * 60;
            if (endMin <= startMin) endMin = Math.min(24 * 60, startMin + 30);
          }
          out.push({
            key: `e:${ev.id}:${occ}:${day}`,
            kind: "event",
            id: ev.id,
            title: ev.title,
            date: day,
            startMin,
            endMin,
            allDay: ev.all_day,
            tone,
            location: ev.location,
            categoryId: ev.category_id,
            status: ev.status,
            event: ev,
            occurrence: occ,
            spanStart: occ,
            spanEnd: days[days.length - 1],
          });
        }
      }
    }

    if (linked.classes) {
      const subjects = new Map((subjectsQ.data ?? []).map((s) => [s.id, s]));
      const cancelled = new Set((cancelledQ.data ?? []).map((c) => `${c.subject_id}|${c.session_date}|${c.start_time.slice(0, 5)}`));
      for (const term of termsQ.data ?? []) {
        const lo = term.start_date > from ? term.start_date : from;
        const hi = term.end_date < to ? term.end_date : to;
        if (hi < lo) continue;
        const termSlots = (slotsQ.data ?? []).filter((s) => s.term_id === term.id);
        if (!termSlots.length) continue;
        for (const day of eachDay(lo, hi)) {
          const dow = weekdayOf(day);
          for (const slot of termSlots) {
            if (slot.weekday !== dow) continue;
            if (slot.valid_from && day < slot.valid_from) continue;
            if (slot.valid_to && day > slot.valid_to) continue;
            const subject = subjects.get(slot.subject_id);
            const isCancelled = cancelled.has(`${slot.subject_id}|${day}|${slot.start_time.slice(0, 5)}`);
            out.push({
              key: `c:${slot.id}:${day}`,
              kind: "class",
              id: slot.id,
              title: subject ? (subject.code ? `${subject.code} · ${subject.name}` : subject.name) : "Class",
              date: day,
              startMin: minutesOfDay(slot.start_time),
              endMin: minutesOfDay(slot.end_time),
              allDay: false,
              tone: subject?.color ?? "blue",
              location: slot.room,
              subtitle: slot.faculty ?? subject?.faculty ?? null,
              status: isCancelled ? "cancelled" : "confirmed",
              href: `/college?date=${day}`,
            });
          }
        }
      }
    }

    if (linked.assignments) {
      const subjects = new Map((subjectsQ.data ?? []).map((s) => [s.id, s]));
      for (const a of assignmentsQ.data ?? []) {
        if (!a.due_at) continue;
        const due = new Date(a.due_at);
        const day = dateKeyInZone(due, tz);
        const m = minutesOfDay(timeInZone(due, tz));
        const subject = a.subject_id ? subjects.get(a.subject_id) : undefined;
        out.push({
          key: `a:${a.id}`,
          kind: "assignment",
          id: a.id,
          title: `Due: ${a.title}`,
          date: day,
          startMin: Math.max(0, m - 30),
          endMin: Math.max(30, m),
          allDay: false,
          tone: subject?.color ?? "peach",
          subtitle: subject?.name ?? null,
          status: a.status,
          href: `/college?tab=assignments&assignment=${a.id}`,
        });
      }
    }

    if (linked.tasks) {
      for (const t of tasksQ.data ?? []) {
        if (!t.due_date) continue;
        const start = t.due_time ? minutesOfDay(t.due_time) : null;
        out.push({
          key: `t:${t.id}`,
          kind: "task",
          id: t.id,
          title: t.title,
          date: t.due_date,
          startMin: start,
          endMin: start === null ? null : start + 30,
          allDay: start === null,
          tone: "butter",
          status: t.status,
          href: `/tasks?task=${t.id}`,
        });
      }
    }

    return out.sort((a, b) => a.date.localeCompare(b.date) || Number(b.allDay) - Number(a.allDay) || (a.startMin ?? 0) - (b.startMin ?? 0));
  }, [eventsQ.data, categories, termsQ.data, subjectsQ.data, slotsQ.data, cancelledQ.data, assignmentsQ.data, tasksQ.data, linked, tz, from, to]);

  return {
    items,
    categories,
    loading: eventsQ.isLoading || categoriesQ.isLoading,
    error: eventsQ.error,
    refetch: eventsQ.refetch,
  };
}

export function groupByDate(items: CalItem[]): Map<DateKey, CalItem[]> {
  const map = new Map<DateKey, CalItem[]>();
  for (const it of items) {
    const list = map.get(it.date) ?? [];
    list.push(it);
    map.set(it.date, list);
  }
  return map;
}
