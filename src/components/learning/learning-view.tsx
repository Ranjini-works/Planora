"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { BookOpen, ExternalLink, Headphones, GraduationCap, Newspaper, NotebookText, Plus, Search, Shapes, Star, Trash2 } from "lucide-react";
import { PageHeader, EmptyState, LoadingCards, ErrorState, Tabs, Badge, ProgressBar } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea, TextField } from "@/components/ui/field";
import { MarkdownEditor, MarkdownView } from "@/components/ui/markdown";
import { useConfirm } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { useNow, useRows, useTable } from "@/lib/data/hooks";
import { fmt, relativeTime } from "@/lib/format";
import { monthKey, shiftMonth } from "@/lib/calculations/dates";
import { cn, isHttpUrl, parseTags } from "@/lib/utils";
import type { LearningItem, LearningKind, LearningNote, LearningStatus } from "@/types/db";

export const KINDS: { value: LearningKind; label: string; icon: typeof BookOpen; tone: string }[] = [
  { value: "book", label: "Books", icon: BookOpen, tone: "peach" },
  { value: "podcast", label: "Podcasts", icon: Headphones, tone: "lavender" },
  { value: "article", label: "Articles", icon: Newspaper, tone: "blue" },
  { value: "course", label: "Courses", icon: GraduationCap, tone: "sage" },
  { value: "other", label: "Other", icon: Shapes, tone: "butter" },
];

export function statusLabel(kind: LearningKind, s: LearningStatus): string {
  if (s === "want") return kind === "podcast" ? "Want to listen" : kind === "course" ? "Want to take" : kind === "book" || kind === "article" ? "Want to read" : "Want to try";
  return { in_progress: "In progress", completed: "Completed", paused: "Paused", dropped: "Dropped" }[s];
}

const STATUS_TONE: Record<LearningStatus, string> = { want: "neutral", in_progress: "butter", completed: "sage", paused: "blue", dropped: "rose" };

export function LearningView() {
  const { today } = useNow();
  const [kind, setKind] = useState<"all" | LearningKind | "notes">("all");
  const [status, setStatus] = useState<"" | LearningStatus>("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"recent" | "title" | "rating">("recent");
  const [selected, setSelected] = useState<LearningItem | null>(null);
  const [quick, setQuick] = useState({ title: "", kind: "book" as LearningKind });
  const { insert } = useTable<LearningItem>("learning_items");
  const toast = useToast();

  const q = useRows<LearningItem[]>(["learning_items"], (sb) => sb.from("learning_items").select("*").order("updated_at", { ascending: false }).limit(2000));
  const items = useMemo(() => q.data ?? [], [q.data]);

  const filtered = useMemo(() => {
    let rows = items;
    if (kind !== "all" && kind !== "notes") rows = rows.filter((i) => i.kind === kind);
    if (status) rows = rows.filter((i) => i.status === status);
    const s = query.trim().toLowerCase();
    if (s) rows = rows.filter((i) => [i.title, i.creator, i.review, ...i.tags].some((v) => v?.toLowerCase().includes(s)));
    const sorted = [...rows];
    if (sort === "title") sorted.sort((a, b) => a.title.localeCompare(b.title));
    if (sort === "rating") sorted.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    return sorted;
  }, [items, kind, status, query, sort]);

  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(monthKey(today), i - 5));
  const completedBy = months.map((m) => ({ m, n: items.filter((i) => i.status === "completed" && i.completed_on?.startsWith(m)).length }));
  const maxN = Math.max(1, ...completedBy.map((c) => c.n));

  async function addQuick(e: FormEvent) {
    e.preventDefault();
    if (!quick.title.trim()) return;
    await insert.mutateAsync({ title: quick.title.trim().slice(0, 300), kind: quick.kind, status: "want" });
    setQuick({ ...quick, title: "" });
    toast.success("Added to your list");
  }

  return (
    <div>
      <PageHeader title="Learning" description="Books, podcasts, articles and courses, with your notes and takeaways." />
      <div className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          <Tabs
            className="mb-4"
            value={kind}
            onChange={setKind}
            tabs={[{ value: "all", label: "All", count: items.length }, ...KINDS.map((k) => ({ value: k.value, label: k.label, count: items.filter((i) => i.kind === k.value).length })), { value: "notes", label: "Notebook" }]}
          />
          {kind === "notes" ? (
            <Notebook itemId={null} title="General notebook" />
          ) : (
            <>
              <form onSubmit={addQuick} className="card mb-4 flex flex-col gap-2 p-3 sm:flex-row">
                <Input value={quick.title} onChange={(e) => setQuick({ ...quick, title: e.target.value })} placeholder="Quick add a title…" aria-label="Title" maxLength={300} />
                <Select value={quick.kind} onChange={(e) => setQuick({ ...quick, kind: e.target.value as LearningKind })} aria-label="Type" className="sm:w-36">
                  {KINDS.map((k) => (
                    <option key={k.value} value={k.value}>{k.label.slice(0, -1)}</option>
                  ))}
                </Select>
                <Button type="submit" variant="primary" loading={insert.isPending}>
                  <Plus className="h-4 w-4" /> Add
                </Button>
              </form>
              <div className="mb-4 flex flex-wrap gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
                  <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search titles, authors, tags" aria-label="Search" className="pl-9" />
                </div>
                <Select value={status} onChange={(e) => setStatus(e.target.value as LearningStatus | "")} aria-label="Filter by status">
                  <option value="">Any status</option>
                  <option value="want">Want to</option>
                  <option value="in_progress">In progress</option>
                  <option value="completed">Completed</option>
                  <option value="paused">Paused</option>
                  <option value="dropped">Dropped</option>
                </Select>
                <Select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort">
                  <option value="recent">Recently updated</option>
                  <option value="title">Title</option>
                  <option value="rating">Rating</option>
                </Select>
              </div>
              {q.error ? (
                <ErrorState onRetry={() => q.refetch()} />
              ) : q.isLoading ? (
                <LoadingCards count={4} className="sm:grid-cols-2" />
              ) : filtered.length === 0 ? (
                <div className="card">
                  <EmptyState icon={BookOpen} tone="peach" title={items.length ? "Nothing matches" : "Start your learning log"} description={items.length ? "Try a different filter." : "Add a book you're reading or a podcast you love. Only the title is required."} />
                </div>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2">
                  {filtered.map((i) => {
                    const meta = KINDS.find((k) => k.value === i.kind)!;
                    const progress = i.progress_total ? Math.min(100, ((i.progress_current ?? 0) / i.progress_total) * 100) : null;
                    return (
                      <li key={i.id}>
                        <button type="button" onClick={() => setSelected(i)} className="card lift flex w-full gap-4 p-4 text-left">
                          {i.cover_url && isHttpUrl(i.cover_url) ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={i.cover_url} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-24 w-16 shrink-0 rounded-lg object-cover" />
                          ) : (
                            <span className={cn("grid h-24 w-16 shrink-0 place-items-center rounded-lg bg-[var(--tone-bg)] text-[var(--tone-ink)]", `tone-${meta.tone}`)}>
                              <meta.icon className="h-6 w-6" />
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold">{i.title}</span>
                            {i.creator ? <span className="block truncate text-[13px] text-muted">{i.creator}</span> : null}
                            <span className="mt-2 flex flex-wrap items-center gap-1.5">
                              <Badge tone={STATUS_TONE[i.status]}>{statusLabel(i.kind, i.status)}</Badge>
                              {i.rating ? <span className="text-[12px] text-butter-strong" aria-label={`${i.rating} of 5 stars`}>{"★".repeat(i.rating)}</span> : null}
                            </span>
                            {progress !== null ? <ProgressBar value={progress} tone={meta.tone} className="mt-2" label="Progress" /> : null}
                            <span className="mt-1.5 block text-[11.5px] text-subtle">Updated {relativeTime(i.updated_at)}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </>
          )}
        </div>
        <aside className="space-y-4">
          <section className="card p-5">
            <h2 className="text-emph">Completed per month</h2>
            <div className="mt-4 flex h-28 items-end gap-2" role="img" aria-label={completedBy.map((c) => `${fmt.monthShort(`${c.m}-01`)}: ${c.n}`).join(", ")}>
              {completedBy.map((c) => (
                <div key={c.m} className="flex flex-1 flex-col items-center gap-1">
                  <span className="text-[11px] font-semibold">{c.n || ""}</span>
                  <span className="w-full rounded-t-lg bg-sage-strong/70" style={{ height: `${(c.n / maxN) * 80 + 4}px` }} />
                  <span className="text-[11px] text-muted">{fmt.monthShort(`${c.m}-01`)}</span>
                </div>
              ))}
            </div>
          </section>
          <section className="card p-5">
            <h2 className="text-emph mb-3">In progress</h2>
            <ul className="space-y-2">
              {items.filter((i) => i.status === "in_progress").slice(0, 6).map((i) => (
                <li key={i.id}>
                  <button type="button" onClick={() => setSelected(i)} className="w-full truncate text-left text-sm hover:underline">{i.title}</button>
                </li>
              ))}
              {!items.some((i) => i.status === "in_progress") ? <li className="text-sm text-muted">Nothing in progress.</li> : null}
            </ul>
          </section>
        </aside>
      </div>
      <LearningItemDialog item={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

export function LearningItemDialog({ item, onClose }: { item: LearningItem | null; onClose: () => void }) {
  const { update, remove } = useTable<LearningItem>("learning_items", ["learning_notes"]);
  const confirm = useConfirm();
  const toast = useToast();
  const { today } = useNow();
  const [d, setD] = useState<Record<string, string>>({});
  useEffect(() => {
    if (!item) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setD({
      title: item.title, creator: item.creator ?? "", kind: item.kind, status: item.status, url: item.url ?? "", cover_url: item.cover_url ?? "",
      rating: item.rating ? String(item.rating) : "", tags: item.tags.join(", "), started_on: item.started_on ?? "", completed_on: item.completed_on ?? "",
      review: item.review ?? "", progress_current: item.progress_current != null ? String(item.progress_current) : "", progress_total: item.progress_total != null ? String(item.progress_total) : "",
    });
  }, [item]);
  if (!item) return <Dialog open={false} onClose={onClose} title="">{null}</Dialog>;
  const set = (k: string, v: string) => setD((x) => ({ ...x, [k]: v }));

  async function save() {
    if (!item || !d.title?.trim()) return;
    if (d.url && !isHttpUrl(d.url)) return toast.error("Link must start with http(s)://");
    if (d.cover_url && !isHttpUrl(d.cover_url)) return toast.error("Cover image must be an http(s) URL");
    const status = d.status as LearningStatus;
    await update.mutateAsync({
      id: item.id,
      title: d.title.trim().slice(0, 300),
      creator: d.creator.trim() || null,
      kind: d.kind as LearningKind,
      status,
      url: d.url.trim() || null,
      cover_url: d.cover_url.trim() || null,
      rating: d.rating ? Number(d.rating) : null,
      tags: parseTags(d.tags),
      started_on: d.started_on || (status === "in_progress" ? today : null),
      completed_on: d.completed_on || (status === "completed" ? today : null),
      review: d.review.trim() || null,
      progress_current: d.progress_current === "" ? null : Math.max(0, Math.round(Number(d.progress_current))),
      progress_total: d.progress_total === "" ? null : Math.max(1, Math.round(Number(d.progress_total))),
    });
    toast.success("Saved");
  }

  return (
    <Dialog
      open={!!item}
      onClose={onClose}
      title={item.title}
      description={item.creator ?? undefined}
      size="xl"
      footer={
        <>
          <Button variant="ghost" className="mr-auto text-danger" onClick={async () => { if (await confirm({ title: `Delete “${item.title}”?`, message: "Its notes are deleted too." })) { await remove.mutateAsync(item.id); onClose(); } }}>
            <Trash2 className="h-4 w-4" /> Delete
          </Button>
          <Button variant="ghost" onClick={onClose}>Close</Button>
          <Button variant="primary" onClick={save} loading={update.isPending}>Save details</Button>
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <div className="space-y-4">
          <TextField label="Title" value={d.title ?? ""} onChange={(e) => set("title", e.target.value)} maxLength={300} />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Author / host" value={d.creator ?? ""} onChange={(e) => set("creator", e.target.value)} optional />
            <Field label="Type">
              <Select value={d.kind} onChange={(e) => set("kind", e.target.value)}>
                {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label.slice(0, -1)}</option>)}
              </Select>
            </Field>
            <Field label="Status">
              <Select value={d.status} onChange={(e) => set("status", e.target.value)}>
                {(["want", "in_progress", "completed", "paused", "dropped"] as LearningStatus[]).map((s) => <option key={s} value={s}>{statusLabel(d.kind as LearningKind, s)}</option>)}
              </Select>
            </Field>
            <Field label="Rating">
              <div className="flex h-[42px] items-center gap-0.5" role="radiogroup" aria-label="Rating">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={Number(d.rating) === n} aria-label={`${n} stars`} onClick={() => set("rating", Number(d.rating) === n ? "" : String(n))} className="p-1">
                    <Star className={cn("h-5 w-5", Number(d.rating) >= n ? "fill-butter-strong text-butter-strong" : "text-line-strong")} />
                  </button>
                ))}
              </div>
            </Field>
            <TextField label="Started" type="date" value={d.started_on ?? ""} onChange={(e) => set("started_on", e.target.value)} />
            <TextField label="Finished" type="date" value={d.completed_on ?? ""} onChange={(e) => set("completed_on", e.target.value)} />
            <TextField label={item.kind === "book" ? "Page" : "Progress"} type="number" min={0} value={d.progress_current ?? ""} onChange={(e) => set("progress_current", e.target.value)} optional />
            <TextField label="of total" type="number" min={1} value={d.progress_total ?? ""} onChange={(e) => set("progress_total", e.target.value)} optional />
          </div>
          <TextField label="Link" type="url" value={d.url ?? ""} onChange={(e) => set("url", e.target.value)} optional placeholder="https://" />
          {item.url && isHttpUrl(item.url) ? (
            <a href={item.url} target="_blank" rel="noopener noreferrer" className="-mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-lavender-strong">
              <ExternalLink className="h-3.5 w-3.5" /> Open
            </a>
          ) : null}
          <TextField label="Cover image URL" type="url" value={d.cover_url ?? ""} onChange={(e) => set("cover_url", e.target.value)} optional />
          <TextField label="Tags" value={d.tags ?? ""} onChange={(e) => set("tags", e.target.value)} optional placeholder="comma, separated" />
          <Field label="Short review" optional>
            <Textarea value={d.review ?? ""} onChange={(e) => set("review", e.target.value)} rows={3} maxLength={5000} />
          </Field>
        </div>
        <Notebook itemId={item.id} title="Notes & takeaways" />
      </div>
    </Dialog>
  );
}

function Notebook({ itemId, title }: { itemId: string | null; title: string }) {
  const { insert, update, remove } = useTable<LearningNote>("learning_notes");
  const confirm = useConfirm();
  const toast = useToast();
  const q = useRows<LearningNote[]>(["learning_notes", itemId ?? "general"], (sb) => {
    const base = sb.from("learning_notes").select("*").order("updated_at", { ascending: false });
    return itemId ? base.eq("item_id", itemId) : base.is("item_id", null);
  });
  const notes = q.data ?? [];
  const [editing, setEditing] = useState<LearningNote | null>(null);
  const [draft, setDraft] = useState({ title: "", content: "" });

  return (
    <section className={itemId ? "" : "card p-5"}>
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-emph flex items-center gap-2"><NotebookText className="h-4 w-4" /> {title}</h3>
        <Button size="sm" onClick={() => { setEditing({ id: "", item_id: itemId, title: "", content_md: "", created_at: "", updated_at: "" }); setDraft({ title: "", content: "" }); }}>
          <Plus className="h-4 w-4" /> New note
        </Button>
      </div>
      {editing ? (
        <div className="space-y-2 rounded-2xl bg-surface-soft p-3">
          <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Note title" aria-label="Note title" maxLength={200} />
          <MarkdownEditor label="Note" value={draft.content} onChange={(v) => setDraft({ ...draft, content: v })} placeholder="Quotes, timestamps, key ideas… Markdown supported." minRows={8} />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setEditing(null)}>Cancel</Button>
            <Button size="sm" variant="primary" onClick={async () => {
              const row = { title: draft.title.trim() || "Notes", content_md: draft.content, item_id: itemId };
              if (editing.id) await update.mutateAsync({ id: editing.id, ...row });
              else await insert.mutateAsync(row);
              toast.success("Note saved");
              setEditing(null);
            }}>Save note</Button>
          </div>
        </div>
      ) : null}
      {notes.length === 0 && !editing ? <p className="text-sm text-muted">No notes yet.</p> : null}
      <ul className="mt-3 space-y-3">
        {notes.map((n) => (
          <li key={n.id} className="rounded-2xl border border-line bg-white p-4">
            <div className="mb-1 flex items-center justify-between gap-2">
              <p className="font-semibold">{n.title}</p>
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => { setEditing(n); setDraft({ title: n.title, content: n.content_md }); }}>Edit</Button>
                <Button size="icon-sm" variant="ghost" aria-label="Delete note" onClick={async () => { if (await confirm({ title: "Delete this note?" })) remove.mutate(n.id); }}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <MarkdownView content={n.content_md} className="text-[15px]" />
          </li>
        ))}
      </ul>
    </section>
  );
}
