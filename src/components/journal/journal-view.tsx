"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, CloudOff, Download, Lightbulb, Loader2, Plus, Save, Search, Trash2 } from "lucide-react";
import { PageHeader, ErrorState, Segmented } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { MarkdownEditor } from "@/components/ui/markdown";
import { useConfirm } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { MiniMonth } from "@/components/calendar/mini-month";
import { useNow, useRows } from "@/lib/data/hooks";
import { useProfile } from "@/lib/data/profile";
import { getSupabase } from "@/lib/supabase/client";
import { isDateKey, monthKey, monthRange } from "@/lib/calculations/dates";
import { fmt } from "@/lib/format";
import { toneClass } from "@/config/branding";
import { cn, downloadFile, errorMessage } from "@/lib/utils";
import type { JournalEntry, Mood } from "@/types/db";
import { JOURNAL_PROMPTS, MOODS, moodMeta } from "./moods";

type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";
interface Draft {
  title: string;
  mood: Mood | null;
  mood_note: string;
  content_md: string;
}
const EMPTY: Draft = { title: "", mood: null, mood_note: "", content_md: "" };
const draftKey = (date: string, id: string | null) => `bloom.journal.draft.${date}.${id ?? "new"}`;

export function JournalView() {
  const params = useSearchParams();
  const { today } = useNow();
  const { profile } = useProfile();
  const initial = params.get("date");
  const [date, setDate] = useState(initial && isDateKey(initial) ? initial : today);
  const [calMonth, setCalMonth] = useState(monthKey(date));
  const [mode, setMode] = useState<"calendar" | "timeline">("calendar");
  const [search, setSearch] = useState("");
  const [moodFilter, setMoodFilter] = useState<"" | Mood>("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [newEntry, setNewEntry] = useState(false);

  const { start, end } = monthRange(calMonth);
  const monthQ = useRows<Pick<JournalEntry, "id" | "entry_date" | "mood">[]>(["journal_entries", "month", calMonth], (sb) =>
    sb.from("journal_entries").select("id,entry_date,mood").gte("entry_date", start).lte("entry_date", end),
  );
  const dayQ = useRows<JournalEntry[]>(["journal_entries", "day", date], (sb) => sb.from("journal_entries").select("*").eq("entry_date", date).order("created_at"));
  const searching = search.trim().length > 1 || !!moodFilter || mode === "timeline";
  const searchQ = useRows<JournalEntry[]>(
    ["journal_entries", "search", search.trim(), moodFilter],
    (sb) => {
      let q = sb.from("journal_entries").select("*").order("entry_date", { ascending: false }).limit(60);
      const s = search.trim().replace(/[%_,()"\\]/g, " ");
      if (s.length > 1) q = q.or(`content_md.ilike.%${s}%,title.ilike.%${s}%,mood_note.ilike.%${s}%`);
      if (moodFilter) q = q.eq("mood", moodFilter);
      return q;
    },
    { enabled: searching },
  );

  const entries = useMemo(() => dayQ.data ?? [], [dayQ.data]);
  const active = newEntry ? null : entries.find((e) => e.id === activeId) ?? entries[0] ?? null;
  const moodByDate = useMemo(() => {
    const m = new Map<string, Mood | null>();
    for (const e of monthQ.data ?? []) if (!m.get(e.entry_date)) m.set(e.entry_date, e.mood);
    return m;
  }, [monthQ.data]);

  function pick(d: string, id?: string) {
    setDate(d);
    setCalMonth(monthKey(d));
    setActiveId(id ?? null);
    setNewEntry(false);
  }

  return (
    <div>
      <PageHeader title="Journal" description="A private diary. Only you can read it." actions={<ExportButton name={profile.display_name} />} />
      <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
        <aside className="space-y-4">
          <div className="card p-4">
            <Segmented label="Browse" value={mode} onChange={setMode} options={[{ value: "calendar", label: "Calendar" }, { value: "timeline", label: "Timeline" }]} className="mb-4 w-full [&>button]:flex-1" />
            {mode === "calendar" ? (
              <>
                <MiniMonth variant="light" month={calMonth} onMonthChange={setCalMonth} selected={date} today={today} weekStart={profile.week_start} onSelect={(d) => pick(d)} marks={new Set(moodByDate.keys())} />
                <div className="mt-3 flex flex-wrap gap-1">
                  {[...moodByDate.entries()].sort().slice(-10).map(([d, m]) => (
                    <button key={d} type="button" onClick={() => pick(d)} title={`${fmt.short(d)}${m ? ` · ${moodMeta(m)?.label}` : ""}`} className="rounded-lg px-1.5 py-0.5 text-[12px] hover:bg-black/5">
                      {moodMeta(m)?.emoji ?? "📝"} {Number(d.slice(8))}
                    </button>
                  ))}
                </div>
              </>
            ) : null}
            <div className="mt-4 space-y-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search entries" aria-label="Search entries" className="pl-9" />
              </div>
              <Select value={moodFilter} onChange={(e) => setMoodFilter(e.target.value as Mood | "")} aria-label="Filter by mood">
                <option value="">Any mood</option>
                {MOODS.map((m) => <option key={m.value} value={m.value}>{m.emoji} {m.label}</option>)}
              </Select>
            </div>
          </div>
          {searching ? (
            <div className="card p-2">
              {searchQ.isLoading ? <p className="p-3 text-sm text-muted">Searching…</p> : (searchQ.data ?? []).length === 0 ? <p className="p-3 text-sm text-muted">No entries found.</p> : (
                <ul className="divide-y divide-line">
                  {(searchQ.data ?? []).map((e) => (
                    <li key={e.id}>
                      <button type="button" onClick={() => pick(e.entry_date, e.id)} className={cn("w-full rounded-xl px-3 py-2.5 text-left hover:bg-surface-soft", e.id === active?.id && "bg-surface-soft")}>
                        <p className="text-[12px] text-muted">{moodMeta(e.mood)?.emoji} {fmt.shortYear(e.entry_date)}</p>
                        <p className="truncate text-sm font-semibold">{e.title || e.content_md.slice(0, 60) || "Untitled"}</p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </aside>

        <section className="min-w-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[22px] font-bold tracking-tight">{date === today ? "Today" : fmt.full(date)}</h2>
            <div className="flex flex-wrap gap-1.5">
              {entries.length > 1 || (entries.length && newEntry) ? entries.map((e, i) => (
                <Button key={e.id} size="sm" variant={!newEntry && e.id === active?.id ? "primary" : "secondary"} onClick={() => { setActiveId(e.id); setNewEntry(false); }}>
                  Entry {i + 1}
                </Button>
              )) : null}
              {entries.length ? <Button size="sm" variant={newEntry ? "primary" : "ghost"} onClick={() => setNewEntry(true)}><Plus className="h-4 w-4" /> Another entry</Button> : null}
            </div>
          </div>
          {dayQ.error ? <ErrorState onRetry={() => dayQ.refetch()} /> : dayQ.isLoading ? <div className="skeleton h-[420px] rounded-[20px]" /> : (
            <EntryEditor key={`${date}:${newEntry ? "new" : active?.id ?? "new"}`} date={date} entry={active} onCreated={(id) => { setActiveId(id); setNewEntry(false); }} onDeleted={() => { setActiveId(null); setNewEntry(false); }} />
          )}
        </section>
      </div>
    </div>
  );
}

function EntryEditor({ date, entry, onCreated, onDeleted }: { date: string; entry: JournalEntry | null; onCreated: (id: string) => void; onDeleted: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [id, setId] = useState<string | null>(entry?.id ?? null);
  const [draft, setDraft] = useState<Draft>(() => (entry ? { title: entry.title ?? "", mood: entry.mood, mood_note: entry.mood_note ?? "", content_md: entry.content_md } : EMPTY));
  const [state, setState] = useState<SaveState>("idle");
  const [restored, setRestored] = useState(false);
  const [promptIdx, setPromptIdx] = useState<number | null>(null);
  const version = useRef(0);
  const savedVersion = useRef(0);
  const saving = useRef<Promise<void> | null>(null);
  const idRef = useRef(id);

  // Restore an unsaved local draft (e.g. after closing the tab or losing connection).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(draftKey(date, entry?.id ?? null));
      if (!raw) return;
      const local = JSON.parse(raw) as Draft & { savedAt: number };
      const serverTime = entry ? new Date(entry.updated_at).getTime() : 0;
      if (local.savedAt > serverTime) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setDraft({ title: local.title, mood: local.mood, mood_note: local.mood_note, content_md: local.content_md });
        setRestored(true);
        version.current += 1;
        setState("dirty");
      } else {
        localStorage.removeItem(draftKey(date, entry?.id ?? null));
      }
    } catch {
      /* ignore malformed drafts */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = useCallback(async () => {
    if (saving.current) await saving.current;
    const v = version.current;
    if (v === savedVersion.current) return;
    const snapshot = draft;
    const empty = !snapshot.content_md.trim() && !snapshot.title.trim() && !snapshot.mood;
    if (!idRef.current && empty) return;
    setState("saving");
    const run = (async () => {
      const sb = getSupabase();
      const row = { title: snapshot.title.trim().slice(0, 200) || null, mood: snapshot.mood, mood_note: snapshot.mood_note.trim().slice(0, 300) || null, content_md: snapshot.content_md };
      try {
        if (idRef.current) {
          const { error } = await sb.from("journal_entries").update(row).eq("id", idRef.current);
          if (error) throw error;
        } else {
          const { data, error } = await sb.from("journal_entries").insert({ ...row, entry_date: date }).select("id").single();
          if (error) throw error;
          localStorage.removeItem(draftKey(date, null));
          setId(data.id);
          idRef.current = data.id;
          onCreated(data.id);
        }
        savedVersion.current = v;
        localStorage.removeItem(draftKey(date, idRef.current));
        setState(version.current === v ? "saved" : "dirty");
        qc.invalidateQueries({ queryKey: ["journal_entries"] });
      } catch {
        setState("error");
      }
    })();
    saving.current = run;
    await run;
    saving.current = null;
  }, [draft, date, onCreated, qc]);

  // Debounced autosave + local backup on every change.
  useEffect(() => {
    if (state !== "dirty") return;
    try {
      localStorage.setItem(draftKey(date, idRef.current), JSON.stringify({ ...draft, savedAt: Date.now() }));
    } catch {
      /* storage full or disabled */
    }
    const t = setTimeout(save, 1200);
    return () => clearTimeout(t);
  }, [draft, state, save, date]);

  // Retry when the connection comes back.
  useEffect(() => {
    const online = () => state === "error" && save();
    window.addEventListener("online", online);
    return () => window.removeEventListener("online", online);
  }, [state, save]);

  // Warn before leaving with unsaved text.
  useEffect(() => {
    const handler = (e: BeforeUnloadEvent) => {
      if (state === "dirty" || state === "saving" || state === "error") {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [state]);

  // Flush on unmount (navigating to another date/page inside the app).
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);
  useEffect(() => () => void saveRef.current(), []);

  function change(patch: Partial<Draft>) {
    version.current += 1;
    setDraft((d) => ({ ...d, ...patch }));
    setState("dirty");
  }

  const prompt = promptIdx !== null ? JOURNAL_PROMPTS[promptIdx % JOURNAL_PROMPTS.length] : undefined;

  return (
    <div className="card overflow-hidden">
      <div className="border-b border-line p-5">
        <p className="mb-2 text-sm font-semibold">How are you feeling?</p>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Mood">
          {MOODS.map((m) => (
            <button key={m.value} type="button" role="radio" aria-checked={draft.mood === m.value} onClick={() => change({ mood: draft.mood === m.value ? null : m.value })}
              className={cn("flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors", toneClass(m.tone),
                draft.mood === m.value ? "border-[var(--tone-ink)] bg-[var(--tone-bg)] text-[var(--tone-ink)]" : "border-line bg-white text-muted hover:text-ink")}>
              <span aria-hidden>{m.emoji}</span> {m.label}
            </button>
          ))}
        </div>
        {draft.mood ? <Input value={draft.mood_note} onChange={(e) => change({ mood_note: e.target.value })} placeholder="A few words about your mood (optional)" aria-label="Mood note" maxLength={300} className="mt-3" /> : null}
      </div>
      <div className="space-y-3 p-5">
        {restored ? <p role="status" className="rounded-xl bg-butter px-3 py-2 text-[13px]">Restored unsaved writing from this device.</p> : null}
        <input value={draft.title} onChange={(e) => change({ title: e.target.value })} placeholder="Title (optional)" aria-label="Entry title" maxLength={200} className="w-full bg-transparent text-[24px] font-bold tracking-tight outline-none placeholder:text-subtle" />
        <MarkdownEditor label="Journal entry" value={draft.content_md} onChange={(v) => change({ content_md: v })} minRows={16} placeholder={prompt ?? "Write about your day… Markdown works: **bold**, lists, > quotes, - [ ] checklists"} className="mx-auto max-w-3xl border-transparent shadow-none" />
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-3">
        <SaveIndicator state={state} />
        <Button size="sm" variant="ghost" onClick={() => setPromptIdx((i) => (i === null ? Math.floor(Math.random() * JOURNAL_PROMPTS.length) : i + 1))}>
          <Lightbulb className="h-4 w-4" /> {prompt ? "Another prompt" : "Need a prompt?"}
        </Button>
        <div className="ml-auto flex gap-2">
          {id ? (
            <Button size="sm" variant="ghost" className="text-danger" onClick={async () => {
              if (!(await confirm({ title: "Delete this entry?", message: "This journal entry will be permanently deleted." }))) return;
              const { error } = await getSupabase().from("journal_entries").delete().eq("id", id);
              if (error) return toast.error(errorMessage(error));
              localStorage.removeItem(draftKey(date, id));
              version.current = savedVersion.current;
              qc.invalidateQueries({ queryKey: ["journal_entries"] });
              toast.success("Entry deleted");
              onDeleted();
            }}><Trash2 className="h-4 w-4" /> Delete</Button>
          ) : null}
          <Button size="sm" variant="primary" onClick={save} disabled={state === "saving"}><Save className="h-4 w-4" /> Save</Button>
        </div>
      </div>
    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  const map = {
    idle: { icon: null, text: "" },
    dirty: { icon: null, text: "Unsaved changes" },
    saving: { icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />, text: "Saving…" },
    saved: { icon: <CheckCircle2 className="h-3.5 w-3.5 text-sage-strong" />, text: "Saved" },
    error: { icon: <CloudOff className="h-3.5 w-3.5 text-danger" />, text: "Not saved. Kept on this device and will retry." },
  }[state];
  return <span role="status" aria-live="polite" className={cn("flex items-center gap-1.5 text-[12.5px]", state === "error" ? "text-danger" : "text-muted")}>{map.icon}{map.text}</span>;
}

function ExportButton({ name }: { name: string | null }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button loading={busy} onClick={async () => {
      setBusy(true);
      const { data, error } = await getSupabase().from("journal_entries").select("*").order("entry_date");
      setBusy(false);
      if (error) return toast.error(errorMessage(error));
      const md = (data as JournalEntry[]).map((e) => `# ${fmt.full(e.entry_date)}${e.title ? ` · ${e.title}` : ""}\n\n${e.mood ? `_Mood: ${moodMeta(e.mood)?.label}${e.mood_note ? ` — ${e.mood_note}` : ""}_\n\n` : ""}${e.content_md}\n`).join("\n---\n\n");
      downloadFile(`${(name || "my").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-journal.md`, md, "text/markdown");
    }}>
      <Download className="h-4 w-4" /> Export
    </Button>
  );
}
