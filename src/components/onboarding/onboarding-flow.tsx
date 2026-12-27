"use client";

import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Select, TextField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { BloomMark } from "@/components/shell/bloom-mark";
import { useProfile } from "@/lib/data/profile";
import { getSupabase } from "@/lib/supabase/client";
import { HABIT_SUGGESTIONS, habitIcon } from "@/config/habit-icons";
import { toneClass, branding } from "@/config/branding";
import { DASHBOARD_WIDGETS, type WidgetId } from "@/components/dashboard/widgets";
import { cn, errorMessage } from "@/lib/utils";

const STEPS = ["You", "Dashboard", "Habits", "Health", "College"] as const;

export function OnboardingFlow() {
  const { profile, updateProfile } = useProfile();
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const zones = useMemo(() => {
    try {
      return (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf("timeZone");
    } catch {
      return ["Asia/Kolkata"];
    }
  }, []);
  const [me, setMe] = useState({ name: profile.display_name ?? "", tz: profile.time_zone, currency: profile.currency, week: String(profile.week_start) });
  const [widgets, setWidgets] = useState<WidgetId[]>(DASHBOARD_WIDGETS.map((w) => w.id));
  const [habits, setHabits] = useState<string[]>([]);
  const [water, setWater] = useState(String(profile.water_goal_ml));
  const [college, setCollege] = useState({ term: "", start: "", end: "", subjects: "" });

  async function finish() {
    setBusy(true);
    const sb = getSupabase();
    try {
      const picked = HABIT_SUGGESTIONS.filter((h) => habits.includes(h.name));
      if (picked.length) {
        const { error } = await sb.from("habits").insert(picked.map((h, i) => ({ name: h.name, icon: h.icon, color: h.color, target_type: h.target_type ?? "check", target_value: h.target_value ?? null, unit: h.unit ?? null, position: i })));
        if (error) throw error;
      }
      if (college.term.trim() && college.start && college.end && college.end >= college.start) {
        const { data: term, error } = await sb.from("college_terms").insert({ name: college.term.trim(), start_date: college.start, end_date: college.end, is_current: true }).select("id").single();
        if (error) throw error;
        const subjects = college.subjects.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20);
        const tones = ["lavender", "sage", "peach", "blue", "butter", "mint", "rose"];
        if (subjects.length) await sb.from("college_subjects").insert(subjects.map((name, i) => ({ term_id: term.id, name: name.slice(0, 120), color: tones[i % tones.length] })));
      }
      await updateProfile({
        display_name: me.name.trim().slice(0, 80) || null,
        time_zone: me.tz,
        currency: me.currency,
        week_start: Number(me.week) as 0 | 1,
        dashboard_widgets: widgets,
        water_goal_ml: Math.max(250, Math.min(10000, Number(water) || 2000)),
        onboarded_at: new Date().toISOString(),
      });
      window.location.href = "/today";
    } catch (e) {
      toast.error(errorMessage(e));
      setBusy(false);
    }
  }

  const last = step === STEPS.length - 1;

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 py-10">
      <div className="mb-8 flex items-center gap-3">
        <BloomMark className="h-10 w-10" />
        <span className="text-xl font-bold">{branding.name}</span>
        <button type="button" onClick={finish} className="ml-auto text-sm font-semibold text-muted underline underline-offset-4">Skip setup</button>
      </div>
      <ol className="mb-6 flex gap-1.5" aria-label="Progress">
        {STEPS.map((s, i) => <li key={s} className={cn("h-1.5 flex-1 rounded-full", i <= step ? "bg-lavender-strong" : "bg-line")} aria-current={i === step ? "step" : undefined}><span className="sr-only">{s}</span></li>)}
      </ol>
      <div className="card animate-fade-up flex-1 p-6" key={step}>
        {step === 0 ? (
          <div className="space-y-4">
            <h1 className="text-[28px] font-bold tracking-tight">Welcome to {branding.name}</h1>
            <p className="text-muted">A few basics so dates, money and reminders feel right.</p>
            <TextField label="What should we call you?" value={me.name} onChange={(e) => setMe({ ...me, name: e.target.value })} maxLength={80} autoFocus />
            <Field label="Time zone"><Select value={me.tz} onChange={(e) => setMe({ ...me, tz: e.target.value })}>{zones.map((z) => <option key={z}>{z}</option>)}</Select></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Currency"><Select value={me.currency} onChange={(e) => setMe({ ...me, currency: e.target.value })}>{["INR", "USD", "EUR", "GBP", "AED", "SGD", "AUD", "CAD"].map((c) => <option key={c}>{c}</option>)}</Select></Field>
              <Field label="Week starts"><Select value={me.week} onChange={(e) => setMe({ ...me, week: e.target.value })}><option value="1">Monday</option><option value="0">Sunday</option></Select></Field>
            </div>
          </div>
        ) : step === 1 ? (
          <div>
            <h1 className="text-[24px] font-bold">Your Today page</h1>
            <p className="mb-4 text-muted">Choose the cards to show. You can change this later.</p>
            <ul className="grid grid-cols-2 gap-2">
              {DASHBOARD_WIDGETS.map((w) => {
                const on = widgets.includes(w.id);
                return <li key={w.id}><button type="button" aria-pressed={on} onClick={() => setWidgets(on ? widgets.filter((x) => x !== w.id) : [...widgets, w.id])} className={cn("flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-semibold", on ? "border-sidebar bg-sidebar text-white" : "border-line bg-white")}>{on ? <Check className="h-4 w-4" /> : null}{w.label}</button></li>;
              })}
            </ul>
          </div>
        ) : step === 2 ? (
          <div>
            <h1 className="text-[24px] font-bold">Start a few habits?</h1>
            <p className="mb-4 text-muted">Pick any to add now. Nothing is added unless you choose it.</p>
            <ul className="grid grid-cols-2 gap-2">
              {HABIT_SUGGESTIONS.map((h) => {
                const on = habits.includes(h.name);
                const Icon = habitIcon(h.icon);
                return <li key={h.name}><button type="button" aria-pressed={on} onClick={() => setHabits(on ? habits.filter((x) => x !== h.name) : [...habits, h.name])} className={cn("flex w-full items-center gap-2.5 rounded-2xl border-2 bg-[var(--tone-bg)] px-3 py-3 text-left text-sm font-semibold", toneClass(h.color), on ? "border-[var(--tone-ink)]" : "border-transparent")}><Icon className="h-5 w-5 text-[var(--tone-ink)]" />{h.name}{on ? <Check className="ml-auto h-4 w-4" /> : null}</button></li>;
              })}
            </ul>
          </div>
        ) : step === 3 ? (
          <div className="space-y-4">
            <h1 className="text-[24px] font-bold">Daily water goal</h1>
            <TextField label="Millilitres per day" type="number" min={250} max={10000} step={250} value={water} onChange={(e) => setWater(e.target.value)} />
            <p className="text-sm text-muted">Reminders can be turned on in Settings whenever you like.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <h1 className="text-[24px] font-bold">College (optional)</h1>
            <p className="text-muted">Add your current term and subjects. You can enter the timetable on the College page.</p>
            <TextField label="Term name" value={college.term} onChange={(e) => setCollege({ ...college, term: e.target.value })} placeholder="e.g. Semester 3" />
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Starts" type="date" value={college.start} onChange={(e) => setCollege({ ...college, start: e.target.value })} />
              <TextField label="Ends" type="date" value={college.end} onChange={(e) => setCollege({ ...college, end: e.target.value })} />
            </div>
            <TextField label="Subjects" value={college.subjects} onChange={(e) => setCollege({ ...college, subjects: e.target.value })} placeholder="Maths, Physics, Design" hint="Comma separated" />
          </div>
        )}
      </div>
      <div className="mt-5 flex justify-between">
        <Button variant="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</Button>
        {last ? <Button variant="primary" size="lg" loading={busy} onClick={finish}>Open my planner</Button> : <Button variant="primary" size="lg" onClick={() => setStep(step + 1)}>Continue</Button>}
      </div>
    </main>
  );
}
