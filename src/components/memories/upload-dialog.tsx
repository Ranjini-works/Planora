"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Camera, CheckCircle2, ImagePlus, Loader2, RotateCcw, X } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Select, TextField } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { useNow, useRows } from "@/lib/data/hooks";
import { useProfile } from "@/lib/data/profile";
import { getSupabase } from "@/lib/supabase/client";
import { randomId, resizeImage, validateImage } from "@/lib/storage";
import { uploadLimits } from "@/config/branding";
import { dateKeyInZone } from "@/lib/calculations/dates";
import { cn, errorMessage, parseTags } from "@/lib/utils";
import type { MemoryCollection } from "@/types/db";

interface Item {
  id: string;
  file: File;
  preview: string;
  status: "queued" | "uploading" | "done" | "error";
  error?: string;
}

export function UploadDialog({ open, onClose, defaultCollection }: { open: boolean; onClose: () => void; defaultCollection?: string }) {
  const { profile } = useProfile();
  const { today, tz } = useNow();
  const qc = useQueryClient();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [meta, setMeta] = useState({ title: "", date: "", location: "", people: "", tags: "", collection: defaultCollection ?? "" });
  const [busy, setBusy] = useState(false);
  const { data: collections = [] } = useRows<MemoryCollection[]>(["memory_collections"], (sb) => sb.from("memory_collections").select("*").order("name"));

  useEffect(() => {
    if (!open) {
      items.forEach((i) => URL.revokeObjectURL(i.preview));
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setItems([]);
      setMeta({ title: "", date: "", location: "", people: "", tags: "", collection: defaultCollection ?? "" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const incoming = Array.from(list).slice(0, uploadLimits.maxFilesPerBatch - items.length);
    const next: Item[] = [];
    for (const file of incoming) {
      const err = validateImage(file);
      next.push({ id: randomId(), file, preview: URL.createObjectURL(file), status: err ? "error" : "queued", error: err ?? undefined });
    }
    if (list.length > incoming.length) toast.info(`Up to ${uploadLimits.maxFilesPerBatch} photos at a time`);
    setItems((x) => [...x, ...next]);
  }

  async function uploadOne(item: Item) {
    const sb = getSupabase();
    setItems((x) => x.map((i) => (i.id === item.id ? { ...i, status: "uploading", error: undefined } : i)));
    try {
      const id = randomId();
      const base = `${profile.id}/${id}`;
      const full = await resizeImage(item.file, uploadLimits.fullMaxSize);
      const thumb = await resizeImage(item.file, uploadLimits.thumbnailMaxSize, 0.8);
      const ext = full ? "webp" : (item.file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
      const fullPath = `${base}.${ext}`;
      const up = await sb.storage.from("memories").upload(fullPath, full?.blob ?? item.file, { contentType: full ? "image/webp" : item.file.type, upsert: false });
      if (up.error) throw up.error;
      let thumbPath: string | null = null;
      if (thumb) {
        thumbPath = `${profile.id}/thumbs/${id}.webp`;
        const t = await sb.storage.from("memories").upload(thumbPath, thumb.blob, { contentType: "image/webp", upsert: false });
        if (t.error) thumbPath = null;
      }
      const takenOn = meta.date || (item.file.lastModified ? dateKeyInZone(new Date(item.file.lastModified), tz) : today);
      const { error } = await sb.from("memories").insert({
        storage_path: fullPath,
        thumb_path: thumbPath,
        width: full?.width ?? null,
        height: full?.height ?? null,
        title: meta.title.trim().slice(0, 200) || null,
        taken_on: takenOn > today ? today : takenOn,
        location: meta.location.trim().slice(0, 200) || null,
        people: meta.people.trim().slice(0, 300) || null,
        tags: parseTags(meta.tags),
        collection_id: meta.collection || null,
      });
      if (error) {
        await sb.storage.from("memories").remove([fullPath, ...(thumbPath ? [thumbPath] : [])]);
        throw error;
      }
      setItems((x) => x.map((i) => (i.id === item.id ? { ...i, status: "done" } : i)));
      return true;
    } catch (err) {
      setItems((x) => x.map((i) => (i.id === item.id ? { ...i, status: "error", error: errorMessage(err) } : i)));
      return false;
    }
  }

  async function uploadAll() {
    setBusy(true);
    const queue = items.filter((i) => i.status === "queued" || (i.status === "error" && !validateImage(i.file)));
    let ok = 0;
    // Two at a time keeps mobile connections responsive.
    for (let i = 0; i < queue.length; i += 2) {
      const results = await Promise.all(queue.slice(i, i + 2).map(uploadOne));
      ok += results.filter(Boolean).length;
    }
    setBusy(false);
    qc.invalidateQueries({ queryKey: ["memories"] });
    if (ok) toast.success(`${ok} photo${ok === 1 ? "" : "s"} added`);
    if (ok === queue.length && ok > 0) onClose();
  }

  const pending = items.filter((i) => i.status === "queued" || (i.status === "error" && !validateImage(i.file))).length;

  return (
    <Dialog
      open={open}
      onClose={() => !busy && onClose()}
      title="Add memories"
      description={`Private to you. JPEG, PNG, WebP, GIF or HEIC up to ${Math.round(uploadLimits.maxImageBytes / 1024 / 1024)} MB each.`}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Close</Button>
          <Button variant="primary" onClick={uploadAll} loading={busy} disabled={!pending}>
            Upload {pending || ""} photo{pending === 1 ? "" : "s"}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div
          className="grid place-items-center rounded-[20px] border-2 border-dashed border-line-strong bg-surface-soft px-4 py-8 text-center"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            addFiles(e.dataTransfer.files);
          }}
        >
          <ImagePlus className="h-8 w-8 text-muted" />
          <p className="mt-2 font-semibold">Drop photos here</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <Button variant="primary" onClick={() => fileRef.current?.click()}>Choose photos</Button>
            <Button onClick={() => cameraRef.current?.click()} className="sm:hidden"><Camera className="h-4 w-4" /> Camera</Button>
          </div>
          <input ref={fileRef} type="file" accept={uploadLimits.acceptedImageTypes.join(",")} multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} />
        </div>

        {items.length ? (
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
            {items.map((i) => (
              <li key={i.id} className="relative aspect-square overflow-hidden rounded-xl bg-surface-soft">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={i.preview} alt="" className="h-full w-full object-cover" />
                <div className={cn("absolute inset-0 grid place-items-center bg-black/30 text-white", i.status === "queued" && "bg-transparent")}>
                  {i.status === "uploading" ? <Loader2 className="h-6 w-6 animate-spin" /> : i.status === "done" ? <CheckCircle2 className="h-7 w-7" /> : null}
                  {i.status === "error" ? (
                    <div className="p-1 text-center">
                      <p className="text-[10.5px] leading-tight">{i.error}</p>
                      {!validateImage(i.file) ? (
                        <button type="button" onClick={() => uploadOne(i)} className="mt-1 inline-flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-ink"><RotateCcw className="h-3 w-3" /> Retry</button>
                      ) : null}
                    </div>
                  ) : null}
                </div>
                {i.status !== "uploading" && i.status !== "done" ? (
                  <button type="button" aria-label="Remove" onClick={() => setItems((x) => x.filter((y) => y.id !== i.id))} className="absolute top-1 right-1 rounded-full bg-black/50 p-1 text-white"><X className="h-3 w-3" /></button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label="Title / caption" value={meta.title} onChange={(e) => setMeta({ ...meta, title: e.target.value })} optional maxLength={200} />
          <TextField label="Date taken" type="date" value={meta.date} max={today} onChange={(e) => setMeta({ ...meta, date: e.target.value })} optional hint="Blank uses each file's date" />
          <TextField label="Place" value={meta.location} onChange={(e) => setMeta({ ...meta, location: e.target.value })} optional maxLength={200} />
          <TextField label="People" value={meta.people} onChange={(e) => setMeta({ ...meta, people: e.target.value })} optional maxLength={300} />
          <TextField label="Tags" value={meta.tags} onChange={(e) => setMeta({ ...meta, tags: e.target.value })} optional placeholder="trip, family" />
          <Field label="Collection" optional>
            <Select value={meta.collection} onChange={(e) => setMeta({ ...meta, collection: e.target.value })}>
              <option value="">None</option>
              {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </Field>
        </div>
      </div>
    </Dialog>
  );
}
