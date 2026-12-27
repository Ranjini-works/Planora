"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { BellRing, Camera, Download, LogOut, Smartphone, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Switch, TextField } from "@/components/ui/field";
import { useConfirm } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { Avatar } from "@/components/shell/avatar";
import { useNow, useRows, useTable } from "@/lib/data/hooks";
import { useProfile } from "@/lib/data/profile";
import { getSupabase } from "@/lib/supabase/client";
import { resizeImage, validateImage } from "@/lib/storage";
import { isValidTimeZone, zonedToInstant } from "@/lib/calculations/dates";
import { relativeTime, formatInstant } from "@/lib/format";
import { currentSubscription, disablePush, enablePush, pushState, sendTestPush, type PushState } from "@/lib/notifications/push-client";
import { downloadFile, errorMessage, toCsv } from "@/lib/utils";
import type { Profile, PushSubscriptionRow, Reminder } from "@/types/db";

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SGD", "AUD", "CAD", "JPY"];

function Section({ id, title, description, children }: { id?: string; title: string; description?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="card scroll-mt-6 p-5 sm:p-6">
      <h2 className="text-[19px] font-bold tracking-tight">{title}</h2>
      {description ? <p className="mt-0.5 text-sm text-muted">{description}</p> : null}
      <div className="mt-5">{children}</div>
    </section>
  );
}

export function SettingsView() {
  const { profile, updateProfile, email } = useProfile();
  const toast = useToast();
  const save = async (patch: Partial<Profile>, message = "Saved") => {
    try {
      await updateProfile(patch);
      toast.success(message);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" description={email} />
      <div className="space-y-5">
        <ProfileSection />
        <Section title="Preferences">
          <PreferencesForm profile={profile} onSave={save} />
        </Section>
        <Section title="Daily targets" description="Used by Health, College and Finance.">
          <TargetsForm profile={profile} onSave={save} />
        </Section>
        <NotificationsSection />
        <RemindersSection />
        <ExportSection />
        <AccountSection />
      </div>
    </div>
  );
}

function ProfileSection() {
  const { profile, updateProfile } = useProfile();
  const toast = useToast();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(profile.display_name ?? "");
  const [busy, setBusy] = useState(false);
  return (
    <Section title="Profile">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
        <div className="flex items-center gap-4">
          <Avatar size={72} />
          <Button size="sm" loading={busy} onClick={() => fileRef.current?.click()}><Camera className="h-4 w-4" /> Change photo</Button>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const err = validateImage(file);
            if (err) return toast.error(err);
            setBusy(true);
            try {
              const resized = await resizeImage(file, 400);
              const path = `${profile.id}/avatar.webp`;
              const { error } = await getSupabase().storage.from("avatars").upload(path, resized?.blob ?? file, { upsert: true, contentType: resized ? "image/webp" : file.type });
              if (error) throw error;
              await updateProfile({ avatar_path: path });
              qc.invalidateQueries({ queryKey: ["signed-url", "avatars"] });
              toast.success("Photo updated");
            } catch (x) {
              toast.error(errorMessage(x));
            } finally {
              setBusy(false);
            }
          }} />
        </div>
        <form className="flex flex-1 items-end gap-2" onSubmit={async (e) => { e.preventDefault(); await updateProfile({ display_name: name.trim().slice(0, 80) || null }); toast.success("Name saved"); }}>
          <TextField label="Display name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="flex-1" />
          <Button type="submit" variant="primary">Save</Button>
        </form>
      </div>
    </Section>
  );
}

function PreferencesForm({ profile, onSave }: { profile: Profile; onSave: (p: Partial<Profile>) => Promise<void> }) {
  const zones = useMemo(() => {
    try {
      return (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf("timeZone");
    } catch {
      return ["Asia/Kolkata", "UTC"];
    }
  }, []);
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Field label="Time zone" hint="Day boundaries and reminders use this.">
        <Select value={profile.time_zone} onChange={(e) => isValidTimeZone(e.target.value) && onSave({ time_zone: e.target.value })}>
          {zones.map((z) => <option key={z} value={z}>{z}</option>)}
        </Select>
      </Field>
      <Field label="Currency">
        <Select value={profile.currency} onChange={(e) => onSave({ currency: e.target.value })}>
          {[...new Set([profile.currency, ...CURRENCIES])].map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
      </Field>
      <Field label="Week starts on">
        <Select value={profile.week_start} onChange={(e) => onSave({ week_start: Number(e.target.value) as 0 | 1 })}>
          <option value={1}>Monday</option>
          <option value={0}>Sunday</option>
        </Select>
      </Field>
      <p className="text-[12.5px] text-muted sm:col-span-3">Planora uses a warm light theme everywhere, with a dark calendar. Changing currency does not convert existing amounts.</p>
    </div>
  );
}

function TargetsForm({ profile, onSave }: { profile: Profile; onSave: (p: Partial<Profile>) => Promise<void> }) {
  const [d, setD] = useState({ water: String(profile.water_goal_ml), attendance: String(profile.attendance_target) });
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Water goal (ml / day)" type="number" min={250} max={10000} step={50} value={d.water} onChange={(e) => setD({ ...d, water: e.target.value })}
          onBlur={() => onSave({ water_goal_ml: Math.max(250, Math.min(10000, Math.round(Number(d.water) || 2000))) })} />
        <TextField label="Default attendance target (%)" type="number" min={0} max={100} value={d.attendance} onChange={(e) => setD({ ...d, attendance: e.target.value })}
          onBlur={() => onSave({ attendance_target: Math.max(0, Math.min(100, Number(d.attendance) || 75)) })} hint="Subjects can override this." />
      </div>
      <Switch checked={profile.on_duty_counts_as_present} onChange={(v) => onSave({ on_duty_counts_as_present: v })} label="Count On Duty as attended"
        description="When off, On Duty classes are excluded from both attended and held." />
    </div>
  );
}

function NotificationsSection() {
  const { profile, updateProfile } = useProfile();
  const toast = useToast();
  const confirm = useConfirm();
  const [state, setState] = useState<PushState>("unsupported");
  const [thisDevice, setThisDevice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const subsQ = useRows<PushSubscriptionRow[]>(["push_subscriptions"], (sb) => sb.from("push_subscriptions").select("id,endpoint,user_agent,last_success_at,failure_count,created_at").order("created_at"));
  const { remove } = useTable<PushSubscriptionRow>("push_subscriptions");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState(pushState());
    currentSubscription().then((s) => setThisDevice(s?.endpoint ?? null)).catch(() => undefined);
  }, []);

  const set = (patch: Partial<Profile>) => updateProfile(patch).catch((e) => toast.error(errorMessage(e)));

  return (
    <Section id="notifications" title="Notifications & reminders" description="Reminders appear in the bell inside Planora. Push notifications also reach this device when the app is closed.">
      <div className="divide-y divide-line">
        <Switch checked={profile.notify_in_app} onChange={(v) => set({ notify_in_app: v })} label="In-app reminders" description="Shown in the notification centre." />
        <div className="py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Push notifications on this device</p>
              <p className="text-[13px] text-muted">
                {state === "unsupported" ? "This browser does not support push. In-app reminders still work." :
                  state === "unconfigured" ? "Push needs VAPID keys on the server (see README). In-app reminders still work." :
                  state === "denied" ? "Blocked in browser settings. Allow notifications for this site to enable." :
                  thisDevice ? "This device is subscribed." : "Not enabled on this device."}
              </p>
            </div>
            <div className="flex gap-2">
              {thisDevice ? (
                <>
                  <Button size="sm" loading={busy} onClick={async () => { setBusy(true); const r = await sendTestPush(); setBusy(false); r.ok ? toast.success(r.message) : toast.error(r.message); }}>
                    <BellRing className="h-4 w-4" /> Send test
                  </Button>
                  <Button size="sm" variant="ghost" onClick={async () => { await disablePush(); setThisDevice(null); subsQ.refetch(); toast.success("Push disabled on this device"); }}>Turn off</Button>
                </>
              ) : (
                <Button size="sm" variant="primary" disabled={state === "unsupported" || state === "unconfigured" || state === "denied"} loading={busy}
                  onClick={async () => {
                    setBusy(true);
                    const r = await enablePush();
                    setBusy(false);
                    setState(pushState());
                    if (!r.ok) return toast.error(r.reason ?? "Could not enable push");
                    const s = await currentSubscription();
                    setThisDevice(s?.endpoint ?? null);
                    if (!profile.notify_push) await set({ notify_push: true });
                    subsQ.refetch();
                    toast.success("Push notifications enabled");
                  }}>
                  Enable push
                </Button>
              )}
            </div>
          </div>
          {state !== "unsupported" && state !== "unconfigured" ? (
            <Switch checked={profile.notify_push} onChange={(v) => set({ notify_push: v })} label="Send push notifications" description="Applies to every subscribed device." />
          ) : null}
          {(subsQ.data ?? []).length ? (
            <ul className="mt-2 space-y-1.5">
              {(subsQ.data ?? []).map((s) => (
                <li key={s.id} className="flex items-center gap-3 rounded-xl bg-surface-soft px-3 py-2 text-[13px]">
                  <Smartphone className="h-4 w-4 text-muted" />
                  <span className="min-w-0 flex-1 truncate">{s.endpoint === thisDevice ? "This device · " : ""}{s.user_agent?.slice(0, 60) ?? "Device"}</span>
                  <span className="text-muted">{s.last_success_at ? `last sent ${relativeTime(s.last_success_at)}` : "never sent"}</span>
                  <button type="button" className="rounded-lg p-1 text-muted hover:text-danger" aria-label="Revoke device" onClick={async () => { if (await confirm({ title: "Remove this device?", confirmLabel: "Remove" })) remove.mutate(s.id); }}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <div className="grid gap-x-6 py-2 sm:grid-cols-2">
          <Switch checked={profile.notify_tasks} onChange={(v) => set({ notify_tasks: v })} label="Tasks" description="Due soon and overdue (tasks with a reminder)." />
          <Switch checked={profile.notify_events} onChange={(v) => set({ notify_events: v })} label="Calendar events" description="Before events with a reminder." />
          <Switch checked={profile.notify_classes} onChange={(v) => set({ notify_classes: v })} label="Classes" description={`${profile.class_lead_min} min before each class.`} />
          <Switch checked={profile.notify_assignments} onChange={(v) => set({ notify_assignments: v })} label="Assignments" description="Before assignment deadlines." />
          <Switch checked={profile.notify_habits} onChange={(v) => set({ notify_habits: v })} label="Habits" description="At each habit's preferred time." />
          <Switch checked={profile.notify_bills} onChange={(v) => set({ notify_bills: v })} label="Bills" description="Days before a bill is due." />
          <Switch checked={profile.notify_water} onChange={(v) => set({ notify_water: v })} label="Water" description="Regular nudges until you reach your goal." />
        </div>
        <div className="grid gap-4 py-4 sm:grid-cols-4">
          <TextField label="Water every (min)" type="number" min={30} max={480} step={15} defaultValue={profile.water_interval_min} onBlur={(e) => set({ water_interval_min: Math.max(30, Math.min(480, Number(e.target.value) || 120)) })} />
          <TextField label="Water from" type="time" defaultValue={profile.water_window_start.slice(0, 5)} onBlur={(e) => e.target.value && set({ water_window_start: e.target.value })} />
          <TextField label="Water until" type="time" defaultValue={profile.water_window_end.slice(0, 5)} onBlur={(e) => e.target.value && set({ water_window_end: e.target.value })} />
          <TextField label="Class lead (min)" type="number" min={0} max={240} defaultValue={profile.class_lead_min} onBlur={(e) => set({ class_lead_min: Math.max(0, Math.min(240, Number(e.target.value) || 0)) })} />
        </div>
        <div className="py-3">
          <Switch checked={profile.quiet_hours_enabled} onChange={(v) => set({ quiet_hours_enabled: v })} label="Quiet hours" description="Push notifications wait until quiet hours end. In-app reminders still collect." />
          {profile.quiet_hours_enabled ? (
            <div className="mt-2 grid max-w-sm grid-cols-2 gap-3">
              <TextField label="From" type="time" defaultValue={profile.quiet_start.slice(0, 5)} onBlur={(e) => e.target.value && set({ quiet_start: e.target.value })} />
              <TextField label="Until" type="time" defaultValue={profile.quiet_end.slice(0, 5)} onBlur={(e) => e.target.value && set({ quiet_end: e.target.value })} />
            </div>
          ) : null}
        </div>
      </div>
    </Section>
  );
}

function RemindersSection() {
  const { today, tz } = useNow();
  const toast = useToast();
  const qc = useQueryClient();
  const { insert, update } = useTable<Reminder>("reminders");
  const q = useRows<Reminder[]>(["reminders"], (sb) => sb.from("reminders").select("*").eq("status", "scheduled").order("fire_at").limit(50));
  const [d, setD] = useState({ title: "", date: today, time: "" });
  return (
    <Section title="Custom reminders" description="One-off reminders that appear in the notification centre (and as push, if enabled).">
      <form className="grid gap-3 sm:grid-cols-[1fr_150px_120px_auto] sm:items-end" onSubmit={async (e) => {
        e.preventDefault();
        if (!d.title.trim() || !d.date || !d.time) return toast.error("Add a title, date and time");
        const fire = zonedToInstant(d.date, d.time, tz);
        await insert.mutateAsync({ title: d.title.trim().slice(0, 200), fire_at: fire.toISOString(), url: "/today" });
        setD({ title: "", date: today, time: "" });
        // Deliver immediately if the time has already passed.
        await getSupabase().rpc("generate_due_notifications");
        qc.invalidateQueries({ queryKey: ["notifications"] });
        toast.success("Reminder scheduled");
      }}>
        <TextField label="Remind me to" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} maxLength={200} />
        <TextField label="Date" type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} />
        <TextField label="Time" type="time" value={d.time} onChange={(e) => setD({ ...d, time: e.target.value })} />
        <Button type="submit" variant="primary" loading={insert.isPending}>Add</Button>
      </form>
      {(q.data ?? []).length ? (
        <ul className="mt-4 divide-y divide-line">
          {(q.data ?? []).map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-2 text-sm">
              <span className="flex-1">{r.title}</span>
              <span className="text-muted">{formatInstant(r.fire_at, tz, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</span>
              <Button size="sm" variant="ghost" onClick={() => update.mutate({ id: r.id, status: "cancelled" })}>Cancel</Button>
            </li>
          ))}
        </ul>
      ) : null}
    </Section>
  );
}

const EXPORT_TABLES = [
  "profiles", "task_lists", "tasks", "calendar_categories", "calendar_events", "habits", "habit_logs", "college_terms", "college_subjects", "timetable_slots",
  "attendance_records", "assignments", "assessment_marks", "learning_items", "learning_notes", "water_logs", "sleep_logs", "workout_types", "workout_logs", "step_logs",
  "finance_categories", "finance_transactions", "savings_goals", "savings_contributions", "recurring_bills", "memory_collections", "memories", "memory_boards",
  "memory_board_items", "journal_entries", "reminders", "notifications",
];

async function fetchAll(table: string) {
  const sb = getSupabase();
  const rows: Record<string, unknown>[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from(table).select("*").range(from, from + 999);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return rows;
}

function ExportSection() {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const date = new Date().toISOString().slice(0, 10);
  async function run(kind: string, fn: () => Promise<void>) {
    setBusy(kind);
    try {
      await fn();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }
  return (
    <Section title="Your data" description="Download everything you have stored. Exports contain only your own records. Photos stay in storage; the backup lists their paths.">
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" loading={busy === "json"} onClick={() => run("json", async () => {
          const backup: Record<string, unknown> = { exported_at: new Date().toISOString(), app: "Planora" };
          for (const t of EXPORT_TABLES) backup[t] = await fetchAll(t);
          downloadFile(`planora-backup-${date}.json`, JSON.stringify(backup, null, 2));
        })}><Download className="h-4 w-4" /> Full JSON backup</Button>
        {[
          ["tasks", "Tasks CSV"],
          ["attendance_records", "Attendance CSV"],
          ["learning_items", "Learning CSV"],
          ["finance_transactions", "Finance CSV"],
        ].map(([t, label]) => (
          <Button key={t} loading={busy === t} onClick={() => run(t, async () => {
            const rows = await fetchAll(t);
            if (!rows.length) return toast.info("Nothing to export yet");
            const clean = rows.map(({ user_id: _u, ...r }) => (void _u, r));
            downloadFile(`planora-${t}-${date}.csv`, toCsv(clean), "text/csv");
          })}><Download className="h-4 w-4" /> {label}</Button>
        ))}
      </div>
      <p className="mt-3 text-[12.5px] text-muted">Finance amounts are in minor units (paise / cents). Cloud sync needs an internet connection; unsaved journal drafts are kept on this device until they sync.</p>
    </Section>
  );
}

function AccountSection() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  return (
    <Section title="Account">
      <div className="flex flex-wrap gap-2">
        <form action="/auth/signout" method="post">
          <Button type="submit"><LogOut className="h-4 w-4" /> Sign out</Button>
        </form>
        <Button variant="ghost" className="text-danger" onClick={() => setOpen(true)}><Trash2 className="h-4 w-4" /> Delete account</Button>
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} title="Delete your account?" size="sm"
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="danger" disabled={text !== "DELETE"} loading={busy} onClick={async () => {
          setBusy(true);
          const res = await fetch("/api/account/delete", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: "DELETE" }) });
          setBusy(false);
          if (!res.ok) {
            const b = (await res.json().catch(() => ({}))) as { message?: string };
            return toast.error(b.message ?? "Could not delete the account");
          }
          window.location.href = "/sign-in";
        }}>Delete forever</Button></>}>
        <p className="text-sm text-muted">This permanently deletes your account, every record and all uploaded photos. Download a backup first if you want to keep anything.</p>
        <Field label='Type "DELETE" to confirm' className="mt-4"><Input value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" /></Field>
      </Dialog>
    </Section>
  );
}
