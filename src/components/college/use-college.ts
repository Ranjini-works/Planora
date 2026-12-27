"use client";

import { useMemo } from "react";
import { useRows } from "@/lib/data/hooks";
import { useProfile } from "@/lib/data/profile";
import { attendanceStats } from "@/lib/calculations/attendance";
import type { AttendanceRecord, CollegeSubject, CollegeTerm, TimetableSlot } from "@/types/db";

export function useTerms() {
  return useRows<CollegeTerm[]>(["college_terms"], (sb) => sb.from("college_terms").select("*").order("start_date", { ascending: false }));
}

export function pickCurrentTerm(terms: CollegeTerm[], today: string): CollegeTerm | undefined {
  return terms.find((t) => t.is_current) ?? terms.find((t) => t.start_date <= today && t.end_date >= today) ?? terms[0];
}

export function useTermData(termId: string | undefined) {
  const enabled = !!termId;
  const subjectsQ = useRows<CollegeSubject[]>(["college_subjects", termId], (sb) => sb.from("college_subjects").select("*").eq("term_id", termId!).order("name"), { enabled });
  const slotsQ = useRows<TimetableSlot[]>(["timetable_slots", termId], (sb) => sb.from("timetable_slots").select("*").eq("term_id", termId!).order("weekday").order("start_time"), { enabled });
  const subjectIds = (subjectsQ.data ?? []).map((s) => s.id);
  const attendanceQ = useRows<AttendanceRecord[]>(
    ["attendance_records", termId, subjectIds.join(",")],
    (sb) => sb.from("attendance_records").select("*").in("subject_id", subjectIds).order("session_date", { ascending: false }).limit(5000),
    { enabled: subjectIds.length > 0 },
  );
  return {
    subjects: subjectsQ.data ?? [],
    slots: slotsQ.data ?? [],
    attendance: attendanceQ.data ?? [],
    loading: subjectsQ.isLoading || slotsQ.isLoading,
    error: subjectsQ.error || slotsQ.error || attendanceQ.error,
  };
}

/** Per-subject attendance stats with the subject's own target (falls back to the profile default). */
export function useSubjectStats(subjects: CollegeSubject[], attendance: AttendanceRecord[]) {
  const { profile } = useProfile();
  return useMemo(() => {
    const opts = { onDutyCountsAsPresent: profile.on_duty_counts_as_present };
    const bySubject = new Map<string, AttendanceRecord[]>();
    for (const r of attendance) {
      const list = bySubject.get(r.subject_id) ?? [];
      list.push(r);
      bySubject.set(r.subject_id, list);
    }
    const perSubject = subjects.map((s) => {
      const records = bySubject.get(s.id) ?? [];
      const stats = attendanceStats(records, opts);
      const target = Number(s.target_attendance ?? profile.attendance_target);
      return { subject: s, records, stats, target, below: stats.percentage !== null && stats.percentage < target };
    });
    const overall = attendanceStats(attendance, opts);
    return { perSubject, overall };
  }, [subjects, attendance, profile.on_duty_counts_as_present, profile.attendance_target]);
}

export function subjectLabel(s: CollegeSubject | undefined): string {
  if (!s) return "Subject";
  return s.code ? `${s.code} · ${s.name}` : s.name;
}
