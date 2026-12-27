"use client";

import { useQuery } from "@tanstack/react-query";
import { getSupabase } from "@/lib/supabase/client";
import { uploadLimits } from "@/config/branding";

const SIGNED_URL_TTL = 60 * 60; // 1 hour

/** Short-lived signed URL for a private object. Cached per path for most of its lifetime. */
export function useSignedUrl(bucket: "memories" | "avatars", path: string | null | undefined) {
  const { data } = useQuery({
    queryKey: ["signed-url", bucket, path],
    enabled: !!path,
    staleTime: (SIGNED_URL_TTL - 300) * 1000,
    gcTime: (SIGNED_URL_TTL - 60) * 1000,
    queryFn: async () => {
      const { data: res, error } = await getSupabase().storage.from(bucket).createSignedUrl(path!, SIGNED_URL_TTL);
      if (error) throw error;
      return res.signedUrl;
    },
  });
  return data ?? null;
}

/** Batch signed URLs (one request) for galleries. */
export function useSignedUrls(bucket: "memories" | "avatars", paths: string[]) {
  const key = [...paths].sort().join("|");
  const { data } = useQuery({
    queryKey: ["signed-urls", bucket, key],
    enabled: paths.length > 0,
    staleTime: (SIGNED_URL_TTL - 300) * 1000,
    queryFn: async () => {
      const { data: res, error } = await getSupabase().storage.from(bucket).createSignedUrls(paths, SIGNED_URL_TTL);
      if (error) throw error;
      const map: Record<string, string> = {};
      for (const r of res) if (r.path && r.signedUrl) map[r.path] = r.signedUrl;
      return map;
    },
  });
  return data ?? {};
}

export function validateImage(file: File): string | null {
  if (!(uploadLimits.acceptedImageTypes as readonly string[]).includes(file.type)) return `${file.name}: unsupported file type`;
  if (file.size > uploadLimits.maxImageBytes) return `${file.name}: larger than ${Math.round(uploadLimits.maxImageBytes / 1024 / 1024)} MB`;
  return null;
}

/**
 * Resizes an image in the browser (JPEG/PNG/WebP) to cap upload size. Falls back to the original file when
 * the browser cannot decode it (e.g. HEIC on desktop).
 */
export async function resizeImage(file: File, maxSize: number, quality = 0.86): Promise<{ blob: Blob; width: number; height: number } | null> {
  if (file.type === "image/gif") return null;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", quality));
    if (!blob) return null;
    return { blob, width, height };
  } catch {
    return null;
  }
}

export function randomId(): string {
  return crypto.randomUUID();
}
