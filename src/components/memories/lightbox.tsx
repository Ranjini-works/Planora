"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, MapPin, Pencil, Trash2, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea, TextField } from "@/components/ui/field";
import { useConfirm } from "@/components/ui/confirm";
import { useToast } from "@/components/ui/toast";
import { useRows, useTable } from "@/lib/data/hooks";
import { useSignedUrl } from "@/lib/storage";
import { getSupabase } from "@/lib/supabase/client";
import { fmt } from "@/lib/format";
import { parseTags } from "@/lib/utils";
import type { Memory, MemoryCollection } from "@/types/db";

export function Lightbox({ memories, index, onIndex, onClose }: { memories: Memory[]; index: number | null; onIndex: (i: number) => void; onClose: () => void }) {
  const m = index !== null ? memories[index] : null;
  const url = useSignedUrl("memories", m?.storage_path);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT" || (e.target as HTMLElement).tagName === "TEXTAREA") return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && index < memories.length - 1) onIndex(index + 1);
      if (e.key === "ArrowLeft" && index > 0) onIndex(index - 1);
    };
    window.addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [index, memories.length, onClose, onIndex]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEditing(false);
  }, [index]);

  if (!m || index === null) return null;

  return (
    <div role="dialog" aria-modal="true" aria-label={m.title ?? "Photo"} className="fixed inset-0 z-[90] flex flex-col bg-[#111]/95 text-white lg:flex-row">
      <div className="relative flex min-h-0 flex-1 items-center justify-center p-4">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={m.title ?? "Memory"} className="max-h-full max-w-full rounded-lg object-contain shadow-2xl" />
        ) : (
          <div className="skeleton h-64 w-64 opacity-20" />
        )}
        <button type="button" onClick={onClose} aria-label="Close" className="absolute top-4 right-4 rounded-full bg-white/10 p-2 hover:bg-white/20"><X className="h-5 w-5" /></button>
        {index > 0 ? <button type="button" onClick={() => onIndex(index - 1)} aria-label="Previous photo" className="absolute left-3 rounded-full bg-white/10 p-2.5 hover:bg-white/20"><ChevronLeft className="h-6 w-6" /></button> : null}
        {index < memories.length - 1 ? <button type="button" onClick={() => onIndex(index + 1)} aria-label="Next photo" className="absolute right-3 rounded-full bg-white/10 p-2.5 hover:bg-white/20"><ChevronRight className="h-6 w-6" /></button> : null}
      </div>
      <aside className="scrollbar-thin max-h-[45dvh] w-full overflow-y-auto bg-surface p-5 text-ink lg:max-h-none lg:w-[360px]">
        {editing ? <EditMemory memory={m} onDone={() => setEditing(false)} onDeleted={onClose} /> : (
          <div className="space-y-3">
            <p className="eyebrow">{fmt.full(m.taken_on)}</p>
            <h2 className="text-xl font-bold">{m.title || "Untitled memory"}</h2>
            {m.location ? <p className="flex items-center gap-2 text-sm"><MapPin className="h-4 w-4 text-muted" /> {m.location}</p> : null}
            {m.people ? <p className="flex items-center gap-2 text-sm"><Users className="h-4 w-4 text-muted" /> {m.people}</p> : null}
            {m.tags.length ? <p className="flex flex-wrap gap-1.5">{m.tags.map((t) => <span key={t} className="rounded-full bg-lavender px-2.5 py-0.5 text-[12px] font-semibold text-lavender-strong">#{t}</span>)}</p> : null}
            {m.notes ? <p className="text-sm leading-relaxed whitespace-pre-wrap">{m.notes}</p> : null}
            <Button size="sm" onClick={() => setEditing(true)}><Pencil className="h-4 w-4" /> Edit details</Button>
            <p className="text-[12px] text-muted">{index + 1} of {memories.length}</p>
          </div>
        )}
      </aside>
    </div>
  );
}

function EditMemory({ memory, onDone, onDeleted }: { memory: Memory; onDone: () => void; onDeleted: () => void }) {
  const { update, invalidate } = useTable<Memory>("memories", ["memory_board_items"]);
  const confirm = useConfirm();
  const toast = useToast();
  const { data: collections = [] } = useRows<MemoryCollection[]>(["memory_collections"], (sb) => sb.from("memory_collections").select("*").order("name"));
  const [d, setD] = useState({ title: memory.title ?? "", taken_on: memory.taken_on, location: memory.location ?? "", people: memory.people ?? "", tags: memory.tags.join(", "), notes: memory.notes ?? "", collection_id: memory.collection_id ?? "" });

  return (
    <div className="space-y-3">
      <TextField label="Title" value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} maxLength={200} />
      <TextField label="Date" type="date" value={d.taken_on} onChange={(e) => setD({ ...d, taken_on: e.target.value })} />
      <TextField label="Place" value={d.location} onChange={(e) => setD({ ...d, location: e.target.value })} maxLength={200} />
      <TextField label="People" value={d.people} onChange={(e) => setD({ ...d, people: e.target.value })} maxLength={300} />
      <TextField label="Tags" value={d.tags} onChange={(e) => setD({ ...d, tags: e.target.value })} />
      <Field label="Collection">
        <Select value={d.collection_id} onChange={(e) => setD({ ...d, collection_id: e.target.value })}>
          <option value="">None</option>
          {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      </Field>
      <Field label="Notes"><Textarea value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} rows={3} maxLength={5000} /></Field>
      <div className="flex flex-wrap gap-2 pt-1">
        <Button variant="primary" size="sm" loading={update.isPending} onClick={async () => {
          await update.mutateAsync({ id: memory.id, title: d.title.trim() || null, taken_on: d.taken_on, location: d.location.trim() || null, people: d.people.trim() || null, tags: parseTags(d.tags), notes: d.notes.trim() || null, collection_id: d.collection_id || null });
          toast.success("Saved");
          onDone();
        }}>Save</Button>
        <Button size="sm" variant="ghost" onClick={onDone}>Cancel</Button>
        <Button size="sm" variant="ghost" className="ml-auto text-danger" onClick={async () => {
          if (!(await confirm({ title: "Delete this memory?", message: "The photo is permanently deleted from your private storage and removed from any boards." }))) return;
          const sb = getSupabase();
          await sb.storage.from("memories").remove([memory.storage_path, ...(memory.thumb_path ? [memory.thumb_path] : [])]);
          const { error } = await sb.from("memories").delete().eq("id", memory.id);
          if (error) return toast.error(error.message);
          invalidate();
          toast.success("Memory deleted");
          onDeleted();
        }}><Trash2 className="h-4 w-4" /> Delete</Button>
      </div>
    </div>
  );
}
