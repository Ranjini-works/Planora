"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowUpToLine, ImagePlus, RotateCcw, RotateCw, Shuffle, StickyNote, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/field";
import { useConfirm } from "@/components/ui/confirm";
import { useRows, useTable } from "@/lib/data/hooks";
import { useSignedUrls } from "@/lib/storage";
import { cn } from "@/lib/utils";
import type { Memory, MemoryBoard, MemoryBoardItem } from "@/types/db";

export const STICKERS = ["🌸", "⭐", "☀️", "🌙", "🦋", "🍃", "💌", "🎈", "🌈", "☕", "📍", "🎧", "✈️", "🐾", "💛", "✨"];
export const BOARD_BACKGROUNDS: Record<string, string> = {
  sky: "linear-gradient(160deg, #eaf2f7 0%, #f4eef4 60%, #fbf4ea 100%)",
  sage: "linear-gradient(160deg, #e7efe3 0%, #f5f1e6 100%)",
  blush: "linear-gradient(160deg, #f6e6e8 0%, #f7efe6 100%)",
  paper: "#f8f4ec",
  night: "linear-gradient(160deg, #2c2b3c 0%, #403a52 100%)",
};
const NOTE_TONES = ["#fff7c7", "#fde2e4", "#e2f0cb", "#dbe9f7", "#efe2f7"];

export function BoardEditor({ board }: { board: MemoryBoard }) {
  const confirm = useConfirm();
  const itemsTable = useTable<MemoryBoardItem>("memory_board_items");
  const boardTable = useTable<MemoryBoard>("memory_boards");
  const q = useRows<MemoryBoardItem[]>(["memory_board_items", board.id], (sb) => sb.from("memory_board_items").select("*").eq("board_id", board.id).order("z"));
  const items = useMemo(() => q.data ?? [], [q.data]);
  const memIds = items.filter((i) => i.memory_id).map((i) => i.memory_id!);
  const memsQ = useRows<Memory[]>(["memories", "board", memIds.join(",")], (sb) => sb.from("memories").select("*").in("id", memIds), { enabled: memIds.length > 0 });
  const mems = new Map((memsQ.data ?? []).map((m) => [m.id, m]));
  const urls = useSignedUrls("memories", (memsQ.data ?? []).map((m) => m.thumb_path ?? m.storage_path));
  const canvas = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ id: string; sx: number; sy: number; ox: number; oy: number; x: number; y: number } | null>(null);
  const [picker, setPicker] = useState(false);
  const [noteText, setNoteText] = useState("");
  const maxZ = items.reduce((a, i) => Math.max(a, i.z), 0);
  const sel = items.find((i) => i.id === selected);

  const add = (row: Partial<MemoryBoardItem>) =>
    itemsTable.insert.mutateAsync({ board_id: board.id, x: 20 + Math.random() * 50, y: 15 + Math.random() * 50, rotation: Math.round((Math.random() - 0.5) * 12), z: maxZ + 1, ...row });

  function onPointerDown(e: React.PointerEvent, it: MemoryBoardItem) {
    e.stopPropagation();
    setSelected(it.id);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ id: it.id, sx: e.clientX, sy: e.clientY, ox: Number(it.x), oy: Number(it.y), x: Number(it.x), y: Number(it.y) });
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!drag || !canvas.current) return;
    const r = canvas.current.getBoundingClientRect();
    const x = Math.max(-5, Math.min(95, drag.ox + ((e.clientX - drag.sx) / r.width) * 100));
    const y = Math.max(-5, Math.min(95, drag.oy + ((e.clientY - drag.sy) / r.height) * 100));
    setDrag({ ...drag, x, y });
  }
  function onPointerUp() {
    if (!drag) return;
    if (Math.abs(drag.x - drag.ox) > 0.3 || Math.abs(drag.y - drag.oy) > 0.3) itemsTable.update.mutate({ id: drag.id, x: Math.round(drag.x * 100) / 100, y: Math.round(drag.y * 100) / 100 });
    setDrag(null);
  }
  function nudge(dx: number, dy: number) {
    if (!sel) return;
    itemsTable.update.mutate({ id: sel.id, x: Math.max(-5, Math.min(95, Number(sel.x) + dx)), y: Math.max(-5, Math.min(95, Number(sel.y) + dy)) });
  }

  return (
    <div>
      {/* Toolbar (image 2) */}
      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-[18px] border border-white/70 bg-white/70 p-2 backdrop-blur">
        <Button size="sm" variant="primary" onClick={() => setPicker(true)}><ImagePlus className="h-4 w-4" /> Add photos</Button>
        <form className="flex items-center gap-1" onSubmit={async (e) => { e.preventDefault(); if (!noteText.trim()) return; await add({ kind: "note", content: noteText.trim().slice(0, 300) }); setNoteText(""); }}>
          <Input value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Write a note or word" aria-label="Note text" className="!min-h-8 w-44 !py-1 text-[13px]" maxLength={300} />
          <Button size="sm" type="submit"><StickyNote className="h-4 w-4" /> Add note</Button>
        </form>
        <div className="flex flex-wrap gap-0.5" aria-label="Stickers">
          {STICKERS.map((s) => (
            <button key={s} type="button" onClick={() => add({ kind: "sticker", content: s })} aria-label={`Add sticker ${s}`} className="grid h-8 w-8 place-items-center rounded-lg text-lg hover:bg-black/5">{s}</button>
          ))}
        </div>
        <div className="ml-auto flex flex-wrap gap-1">
          <select aria-label="Board background" value={board.background} onChange={(e) => boardTable.update.mutate({ id: board.id, background: e.target.value })} className="h-8 rounded-lg border border-line-strong bg-white px-2 text-[13px]">
            {Object.keys(BOARD_BACKGROUNDS).map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <Button size="sm" onClick={() => items.forEach((it) => itemsTable.update.mutate({ id: it.id, x: 5 + Math.random() * 70, y: 5 + Math.random() * 65, rotation: Math.round((Math.random() - 0.5) * 16) }))} disabled={!items.length}>
            <Shuffle className="h-4 w-4" /> Shuffle
          </Button>
        </div>
      </div>
      {sel ? (
        <div className="mb-3 flex flex-wrap items-center gap-1.5 text-sm" role="toolbar" aria-label="Selected item">
          <span className="mr-1 text-muted">Selected:</span>
          <Button size="sm" onClick={() => itemsTable.update.mutate({ id: sel.id, z: maxZ + 1 })}><ArrowUpToLine className="h-4 w-4" /> Bring to front</Button>
          <Button size="icon-sm" aria-label="Rotate left" onClick={() => itemsTable.update.mutate({ id: sel.id, rotation: Math.max(-45, Number(sel.rotation) - 5) })}><RotateCcw className="h-4 w-4" /></Button>
          <Button size="icon-sm" aria-label="Rotate right" onClick={() => itemsTable.update.mutate({ id: sel.id, rotation: Math.min(45, Number(sel.rotation) + 5) })}><RotateCw className="h-4 w-4" /></Button>
          <Button size="icon-sm" aria-label="Smaller" onClick={() => itemsTable.update.mutate({ id: sel.id, scale: Math.max(0.4, Number(sel.scale) - 0.15) })}><ZoomOut className="h-4 w-4" /></Button>
          <Button size="icon-sm" aria-label="Bigger" onClick={() => itemsTable.update.mutate({ id: sel.id, scale: Math.min(2.5, Number(sel.scale) + 0.15) })}><ZoomIn className="h-4 w-4" /></Button>
          <span className="text-[12px] text-muted">Move:</span>
          {[["←", -3, 0], ["↑", 0, -3], ["↓", 0, 3], ["→", 3, 0]].map(([l, dx, dy]) => (
            <Button key={l as string} size="icon-sm" aria-label={`Move ${l}`} onClick={() => nudge(dx as number, dy as number)}>{l}</Button>
          ))}
          <Button size="sm" variant="ghost" className="text-danger" onClick={async () => { if (await confirm({ title: "Remove from board?", message: "The photo stays in your memories.", confirmLabel: "Remove" })) { itemsTable.remove.mutate(sel.id); setSelected(null); } }}>
            <Trash2 className="h-4 w-4" /> Delete
          </Button>
        </div>
      ) : null}

      <div
        ref={canvas}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerDown={() => setSelected(null)}
        className="relative aspect-[4/5] w-full touch-none overflow-hidden rounded-[24px] border border-white/60 shadow-card sm:aspect-[16/10]"
        style={{ background: BOARD_BACKGROUNDS[board.background] ?? BOARD_BACKGROUNDS.sky }}
        aria-label={`${board.name} board`}
      >
        <p className={cn("pointer-events-none absolute right-6 bottom-5 text-[42px] font-bold tracking-tight opacity-25 select-none sm:text-[64px]", board.background === "night" ? "text-white" : "text-[#9a8fb8]")}>{board.name}</p>
        {items.length === 0 ? <p className="absolute inset-0 grid place-items-center text-sm text-muted">Add photos, notes and stickers, then drag them around.</p> : null}
        {items.map((it) => {
          const pos = drag?.id === it.id ? { x: drag.x, y: drag.y } : { x: Number(it.x), y: Number(it.y) };
          const m = it.memory_id ? mems.get(it.memory_id) : undefined;
          const url = m ? urls[m.thumb_path ?? m.storage_path] : undefined;
          return (
            <div
              key={it.id}
              role="button"
              tabIndex={0}
              aria-label={it.kind === "photo" ? m?.title ?? "Photo" : it.content ?? it.kind}
              aria-pressed={selected === it.id}
              onPointerDown={(e) => onPointerDown(e, it)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setSelected(it.id); }}
              className={cn("absolute cursor-grab select-none active:cursor-grabbing", selected === it.id && "outline-2 outline-offset-4 outline-dashed outline-black/40")}
              style={{ left: `${pos.x}%`, top: `${pos.y}%`, zIndex: it.z, transform: `rotate(${it.rotation}deg) scale(${it.scale})`, transformOrigin: "center" }}
            >
              {it.kind === "photo" ? (
                <figure className="w-[120px] bg-white p-2 pb-1 shadow-[0_8px_20px_-8px_rgba(0,0,0,0.35)] sm:w-[170px]">
                  {url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={url} alt="" draggable={false} className="aspect-[4/3.4] w-full object-cover" />
                  ) : <div className="aspect-[4/3.4] w-full bg-surface-soft" />}
                  <figcaption className="truncate py-1 text-center text-[11px] font-semibold text-black/70 sm:text-[12.5px]">{m?.title ?? m?.location ?? ""}</figcaption>
                </figure>
              ) : it.kind === "sticker" ? (
                <span className="block text-[40px] drop-shadow-sm sm:text-[52px]">{it.content}</span>
              ) : (
                <p className="max-w-[180px] rounded-sm px-3 py-2.5 text-[14px] leading-snug font-semibold text-black/75 shadow-[0_6px_14px_-8px_rgba(0,0,0,0.35)]" style={{ background: NOTE_TONES[(it.content?.length ?? 0) % NOTE_TONES.length] }}>
                  {it.content}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-[12.5px] text-muted">Drag to arrange. Select an item to rotate, resize, move with buttons, or bring it to the front.</p>
      <PhotoPicker open={picker} onClose={() => setPicker(false)} onPick={async (ms) => { for (const m of ms) await add({ kind: "photo", memory_id: m.id }); setPicker(false); }} />
    </div>
  );
}

function PhotoPicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (m: Memory[]) => void }) {
  const q = useRows<Memory[]>(["memories", "picker"], (sb) => sb.from("memories").select("*").order("taken_on", { ascending: false }).limit(120), { enabled: open });
  const list = q.data ?? [];
  const urls = useSignedUrls("memories", list.map((m) => m.thumb_path ?? m.storage_path));
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <Dialog open={open} onClose={onClose} title="Pin photos to this board" size="lg"
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!picked.length} onClick={() => { onPick(list.filter((m) => picked.includes(m.id))); setPicked([]); }}>Add {picked.length || ""}</Button></>}>
      {list.length === 0 ? <p className="text-sm text-muted">Upload some memories first.</p> : (
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {list.map((m) => {
            const on = picked.includes(m.id);
            return (
              <li key={m.id}>
                <button type="button" aria-pressed={on} onClick={() => setPicked((p) => (on ? p.filter((x) => x !== m.id) : [...p, m.id]))} className={cn("relative block aspect-square w-full overflow-hidden rounded-xl", on && "ring-4 ring-lavender-strong")}>
                  {urls[m.thumb_path ?? m.storage_path] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={urls[m.thumb_path ?? m.storage_path]} alt={m.title ?? ""} className="h-full w-full object-cover" loading="lazy" />
                  ) : <span className="skeleton block h-full w-full" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </Dialog>
  );
}
