"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useInfiniteQuery } from "@tanstack/react-query";
import { ArrowLeft, FolderHeart, ImagePlus, Images, LayoutDashboard, MapPin, Plus, Search, Trash2 } from "lucide-react";
import { PageHeader, EmptyState, ErrorState, LoadingCards, Tabs } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, TextField } from "@/components/ui/field";
import { useConfirm } from "@/components/ui/confirm";
import { useRows, useTable } from "@/lib/data/hooks";
import { useSignedUrls } from "@/lib/storage";
import { getSupabase } from "@/lib/supabase/client";
import { fmt } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Memory, MemoryBoard, MemoryCollection } from "@/types/db";
import { UploadDialog } from "./upload-dialog";
import { Lightbox } from "./lightbox";
import { BOARD_BACKGROUNDS, BoardEditor } from "./board-editor";

const PAGE = 48;
type Tab = "gallery" | "timeline" | "boards" | "collections";

/** PostgREST or() filters treat , ( ) " as syntax and % _ as wildcards; strip them from user search text. */
function escapeLike(s: string) {
  return s.replace(/[%_\\,()"*:]/g, " ").trim().slice(0, 100);
}

export function MemoriesView() {
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>("gallery");
  const [uploadOpen, setUploadOpen] = useState(params.get("upload") === "1");
  const [filters, setFilters] = useState({ text: "", tag: "", collection: "", year: "" });
  const [applied, setApplied] = useState(filters);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [boardId, setBoardId] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setApplied(filters), 300);
    return () => clearTimeout(t);
  }, [filters]);

  const collectionsQ = useRows<MemoryCollection[]>(["memory_collections"], (sb) => sb.from("memory_collections").select("*").order("name"));
  const collections = collectionsQ.data ?? [];

  const memQ = useInfiniteQuery({
    queryKey: ["memories", "feed", applied],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      let q = getSupabase().from("memories").select("*").order("taken_on", { ascending: false }).order("created_at", { ascending: false });
      if (applied.text.trim()) {
        const t = escapeLike(applied.text.trim());
        q = q.or(`title.ilike.%${t}%,location.ilike.%${t}%,people.ilike.%${t}%,notes.ilike.%${t}%`);
      }
      if (applied.tag.trim()) q = q.contains("tags", [applied.tag.trim().toLowerCase()]);
      if (applied.collection) q = q.eq("collection_id", applied.collection);
      if (applied.year) q = q.gte("taken_on", `${applied.year}-01-01`).lte("taken_on", `${applied.year}-12-31`);
      const { data, error } = await q.range(pageParam, pageParam + PAGE - 1);
      if (error) throw error;
      return data as Memory[];
    },
    getNextPageParam: (last, all) => (last.length === PAGE ? all.length * PAGE : undefined),
  });
  const memories = useMemo(() => memQ.data?.pages.flat() ?? [], [memQ.data]);
  const urls = useSignedUrls("memories", memories.map((m) => m.thumb_path ?? m.storage_path));
  const years = useMemo(() => {
    const y = new Date().getFullYear();
    return Array.from({ length: 15 }, (_, i) => String(y - i));
  }, []);

  if (boardId) return <BoardScreen boardId={boardId} onBack={() => setBoardId(null)} />;

  return (
    <div>
      <PageHeader
        title="Memories"
        description="A private photo diary: places, people, collections and your own vision boards."
        actions={<Button variant="primary" onClick={() => setUploadOpen(true)}><ImagePlus className="h-4 w-4" /> Add photos</Button>}
      />
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ value: "gallery", label: "Gallery" }, { value: "timeline", label: "Timeline" }, { value: "boards", label: "Vision boards" }, { value: "collections", label: "Collections", count: collections.length }]} />

      {tab === "gallery" || tab === "timeline" ? (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <div className="relative min-w-[200px] flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input value={filters.text} onChange={(e) => setFilters({ ...filters, text: e.target.value })} placeholder="Search captions, places, people" aria-label="Search memories" className="pl-9" />
            </div>
            <Input value={filters.tag} onChange={(e) => setFilters({ ...filters, tag: e.target.value })} placeholder="#tag" aria-label="Filter by tag" className="w-28" />
            <Select value={filters.collection} onChange={(e) => setFilters({ ...filters, collection: e.target.value })} aria-label="Filter by collection">
              <option value="">All collections</option>
              {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Select value={filters.year} onChange={(e) => setFilters({ ...filters, year: e.target.value })} aria-label="Filter by year">
              <option value="">Any year</option>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </Select>
          </div>
          {memQ.error ? <ErrorState onRetry={() => memQ.refetch()} /> : memQ.isLoading ? <LoadingCards count={6} className="grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" /> : memories.length === 0 ? (
            <div className="card">
              <EmptyState icon={Images} tone="rose" title={Object.values(applied).some(Boolean) ? "No memories match" : "Your first memory goes here"}
                description="Upload photos from your phone or computer. They are stored privately and only you can see them."
                action={<Button variant="primary" onClick={() => setUploadOpen(true)}><ImagePlus className="h-4 w-4" /> Add photos</Button>} />
            </div>
          ) : tab === "gallery" ? (
            <ul className="columns-2 gap-3 sm:columns-3 lg:columns-4 [&>li]:mb-3">
              {memories.map((m, i) => (
                <li key={m.id} className="break-inside-avoid">
                  <button type="button" onClick={() => setLightbox(i)} className={cn("lift group block w-full overflow-hidden rounded-[18px] bg-white p-2 text-left shadow-card", i % 5 === 1 && "rotate-[-0.6deg]", i % 5 === 3 && "rotate-[0.6deg]")}>
                    <div className="overflow-hidden rounded-[12px] bg-surface-soft" style={{ aspectRatio: m.width && m.height ? `${m.width}/${m.height}` : "4/3" }}>
                      {urls[m.thumb_path ?? m.storage_path] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={urls[m.thumb_path ?? m.storage_path]} alt={m.title ?? "Memory"} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                      ) : <span className="skeleton block h-full w-full" />}
                    </div>
                    <div className="px-1 pt-2 pb-0.5">
                      {m.title ? <p className="truncate text-[13.5px] font-semibold">{m.title}</p> : null}
                      <p className="flex items-center gap-1 truncate text-[12px] text-muted">{fmt.shortYear(m.taken_on)}{m.location ? <><MapPin className="ml-1 h-3 w-3" />{m.location}</> : null}</p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Timeline memories={memories} urls={urls} onOpen={setLightbox} />
          )}
          {memQ.hasNextPage ? (
            <div className="mt-6 text-center"><Button onClick={() => memQ.fetchNextPage()} loading={memQ.isFetchingNextPage}>Load more</Button></div>
          ) : null}
        </>
      ) : tab === "boards" ? (
        <BoardsList onOpen={setBoardId} />
      ) : (
        <CollectionsList collections={collections} onOpen={(id) => { setFilters({ ...filters, collection: id }); setTab("gallery"); }} />
      )}

      <UploadDialog open={uploadOpen} onClose={() => setUploadOpen(false)} />
      <Lightbox memories={memories} index={lightbox} onIndex={setLightbox} onClose={() => setLightbox(null)} />
    </div>
  );
}

function Timeline({ memories, urls, onOpen }: { memories: Memory[]; urls: Record<string, string>; onOpen: (i: number) => void }) {
  const groups = useMemo(() => {
    const map = new Map<string, { day: string; items: { m: Memory; i: number }[] }[]>();
    memories.forEach((m, i) => {
      const month = m.taken_on.slice(0, 7);
      const days = map.get(month) ?? [];
      let day = days.find((d) => d.day === m.taken_on);
      if (!day) {
        day = { day: m.taken_on, items: [] };
        days.push(day);
      }
      day.items.push({ m, i });
      map.set(month, days);
    });
    return [...map.entries()];
  }, [memories]);
  return (
    <ol className="relative space-y-8 border-l-2 border-line pl-6">
      {groups.map(([month, days]) => (
        <li key={month}>
          <span className="absolute -left-[7px] mt-1.5 h-3 w-3 rounded-full bg-lavender-strong" aria-hidden />
          <h2 className="text-[20px] font-bold">{fmt.monthYear(`${month}-01`)}</h2>
          <div className="mt-3 space-y-4">
            {days.map((d) => (
              <div key={d.day}>
                <p className="eyebrow mb-2">{fmt.long(d.day)}</p>
                <ul className="flex flex-wrap gap-2">
                  {d.items.map(({ m, i }) => (
                    <li key={m.id}>
                      <button type="button" onClick={() => onOpen(i)} className="block h-28 w-28 overflow-hidden rounded-2xl bg-surface-soft sm:h-36 sm:w-36" aria-label={m.title ?? `Photo from ${fmt.long(m.taken_on)}`}>
                        {urls[m.thumb_path ?? m.storage_path] ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={urls[m.thumb_path ?? m.storage_path]} alt="" loading="lazy" className="h-full w-full object-cover" />
                        ) : null}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}

function BoardsList({ onOpen }: { onOpen: (id: string) => void }) {
  const q = useRows<MemoryBoard[]>(["memory_boards"], (sb) => sb.from("memory_boards").select("*").order("created_at", { ascending: false }));
  const { insert, remove } = useTable<MemoryBoard>("memory_boards", ["memory_board_items"]);
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  return (
    <section>
      <div className="mb-4 flex justify-end"><Button variant="primary" onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> New board</Button></div>
      {(q.data ?? []).length === 0 ? (
        <div className="card"><EmptyState icon={LayoutDashboard} tone="lavender" title="Create a vision board" description="Pin your own photos, notes and stickers on a scrapbook canvas." /></div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(q.data ?? []).map((b) => (
            <li key={b.id} className="group relative">
              <button type="button" onClick={() => onOpen(b.id)} className="lift block aspect-[16/10] w-full overflow-hidden rounded-[22px] p-5 text-left shadow-card" style={{ background: BOARD_BACKGROUNDS[b.background] ?? BOARD_BACKGROUNDS.sky }}>
                <span className={cn("text-[26px] font-bold tracking-tight", b.background === "night" ? "text-white" : "text-[#6f6592]")}>{b.name}</span>
              </button>
              <button type="button" aria-label={`Delete ${b.name}`} onClick={async () => { if (await confirm({ title: `Delete ${b.name}?`, message: "Photos stay in your memories." })) remove.mutate(b.id); }} className="absolute top-3 right-3 rounded-full bg-white/80 p-2 opacity-0 group-hover:opacity-100 focus:opacity-100">
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} title="New vision board" size="sm"
        footer={<><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="primary" disabled={!name.trim()} onClick={async () => { const [b] = await insert.mutateAsync({ name: name.trim().slice(0, 80) }); setOpen(false); setName(""); onOpen(b.id); }}>Create</Button></>}>
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. 2026, Summer, Bloom" maxLength={80} autoFocus />
      </Dialog>
    </section>
  );
}

function BoardScreen({ boardId, onBack }: { boardId: string; onBack: () => void }) {
  const q = useRows<MemoryBoard[]>(["memory_boards"], (sb) => sb.from("memory_boards").select("*").order("created_at", { ascending: false }));
  const board = q.data?.find((b) => b.id === boardId);
  return (
    <div>
      <Button variant="ghost" className="mb-3 -ml-2" onClick={onBack}><ArrowLeft className="h-4 w-4" /> All boards</Button>
      {board ? (
        <>
          <h1 className="mb-4 text-[30px] font-bold tracking-tight">{board.name}</h1>
          <BoardEditor board={board} />
        </>
      ) : q.isLoading ? <LoadingCards count={1} /> : <p>Board not found.</p>}
    </div>
  );
}

function CollectionsList({ collections, onOpen }: { collections: MemoryCollection[]; onOpen: (id: string) => void }) {
  const { insert, update, remove } = useTable<MemoryCollection>("memory_collections", ["memories"]);
  const confirm = useConfirm();
  const [dialog, setDialog] = useState<{ open: boolean; c?: MemoryCollection }>({ open: false });
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  return (
    <section>
      <div className="mb-4 flex justify-end"><Button variant="primary" onClick={() => { setName(""); setDesc(""); setDialog({ open: true }); }}><Plus className="h-4 w-4" /> New collection</Button></div>
      {collections.length === 0 ? (
        <div className="card"><EmptyState icon={FolderHeart} tone="peach" title="No collections yet" description="Group photos into albums like “Goa trip” or “Family”." /></div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {collections.map((c) => (
            <li key={c.id} className="card flex items-center gap-3 p-4">
              <FolderHeart className="h-5 w-5 text-peach-strong" />
              <button type="button" onClick={() => onOpen(c.id)} className="min-w-0 flex-1 text-left">
                <p className="truncate font-semibold">{c.name}</p>
                {c.description ? <p className="truncate text-[12.5px] text-muted">{c.description}</p> : null}
              </button>
              <Button size="sm" variant="ghost" onClick={() => { setName(c.name); setDesc(c.description ?? ""); setDialog({ open: true, c }); }}>Edit</Button>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={dialog.open} onClose={() => setDialog({ open: false })} title={dialog.c ? "Edit collection" : "New collection"} size="sm"
        footer={<>
          {dialog.c ? <Button variant="ghost" className="mr-auto text-danger" onClick={async () => { if (await confirm({ title: `Delete ${dialog.c!.name}?`, message: "Photos are kept and simply leave the collection." })) { await remove.mutateAsync(dialog.c!.id); setDialog({ open: false }); } }}><Trash2 className="h-4 w-4" /></Button> : null}
          <Button variant="ghost" onClick={() => setDialog({ open: false })}>Cancel</Button>
          <Button variant="primary" disabled={!name.trim()} onClick={async () => {
            const row = { name: name.trim().slice(0, 80), description: desc.trim() || null };
            if (dialog.c) await update.mutateAsync({ id: dialog.c.id, ...row });
            else await insert.mutateAsync(row);
            setDialog({ open: false });
          }}>Save</Button>
        </>}>
        <div className="space-y-4">
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoFocus />
          <TextField label="Description" value={desc} onChange={(e) => setDesc(e.target.value)} optional maxLength={500} />
        </div>
      </Dialog>
    </section>
  );
}
