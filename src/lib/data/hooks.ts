"use client";

import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useToast } from "@/components/ui/toast";
import { errorMessage } from "@/lib/utils";
import { dateKeyInZone, timeInZone } from "@/lib/calculations/dates";
import { useProfile } from "./profile";

type Result<T> = PromiseLike<{ data: T | null; error: PostgrestError | null }>;

/** Runs a Supabase query through TanStack Query. Keys start with the table name so mutations can invalidate them. */
export function useRows<T>(key: QueryKey, fn: (sb: SupabaseClient) => Result<T>, options: { enabled?: boolean } = {}) {
  return useQuery<T>({
    queryKey: key,
    enabled: options.enabled ?? true,
    queryFn: async () => {
      const { data, error } = await fn(getSupabase());
      if (error) throw error;
      return (data ?? ([] as unknown)) as T;
    },
  });
}

/** Standard insert / update / delete / upsert against one table. RLS + column defaults set user_id, never the client. */
export function useTable<Row extends { id: string }>(table: string, alsoInvalidate: string[] = []) {
  const qc = useQueryClient();
  const toast = useToast();
  const keys = [table, ...alsoInvalidate];

  const invalidate = useCallback(() => {
    keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qc, table, alsoInvalidate.join("|")]);

  const onError = (err: unknown) => toast.error(errorMessage(err));

  const insert = useMutation({
    mutationFn: async (values: Partial<Row> | Partial<Row>[]) => {
      const { data, error } = await getSupabase().from(table).insert(values as never).select();
      if (error) throw error;
      return data as Row[];
    },
    onSuccess: invalidate,
    onError,
  });

  const update = useMutation({
    mutationFn: async ({ id, ...patch }: Partial<Row> & { id: string }) => {
      const { data, error } = await getSupabase().from(table).update(patch as never).eq("id", id).select().single();
      if (error) throw error;
      return data as Row;
    },
    onSuccess: invalidate,
    onError,
  });

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await getSupabase().from(table).delete().eq("id", id);
      if (error) throw error;
      return id;
    },
    onSuccess: invalidate,
    onError,
  });

  const upsert = useMutation({
    mutationFn: async ({ values, onConflict }: { values: Partial<Row> | Partial<Row>[]; onConflict: string }) => {
      const { data, error } = await getSupabase().from(table).upsert(values as never, { onConflict }).select();
      if (error) throw error;
      return data as Row[];
    },
    onSuccess: invalidate,
    onError,
  });

  return { insert, update, remove, upsert, invalidate };
}

/** Local date/time in the profile's time zone, refreshed every 30 seconds so day boundaries roll over. */
export function useNow() {
  const { profile } = useProfile();
  const tz = profile.time_zone || "Asia/Kolkata";
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    const onVis = () => document.visibilityState === "visible" && setNow(new Date());
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  return { now, tz, today: dateKeyInZone(now, tz), time: timeInZone(now, tz) };
}
