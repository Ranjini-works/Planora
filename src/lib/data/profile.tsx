"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getSupabase } from "@/lib/supabase/client";
import type { Profile } from "@/types/db";

interface ProfileContextValue {
  profile: Profile;
  email: string;
  updateProfile: (patch: Partial<Profile>) => Promise<Profile>;
  saving: boolean;
}

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ initial, email, children }: { initial: Profile; email: string; children: ReactNode }) {
  const qc = useQueryClient();
  const { data } = useQuery<Profile>({
    queryKey: ["profiles", "me"],
    initialData: initial,
    queryFn: async () => {
      const { data: row, error } = await getSupabase().from("profiles").select("*").eq("id", initial.id).single();
      if (error) throw error;
      return row as Profile;
    },
  });

  const mutation = useMutation({
    mutationFn: async (patch: Partial<Profile>) => {
      // id / timestamps are never sent from the client
      const { id: _id, created_at: _c, updated_at: _u, ...safe } = patch;
      void _id;
      void _c;
      void _u;
      const { data: row, error } = await getSupabase().from("profiles").update(safe).eq("id", initial.id).select().single();
      if (error) throw error;
      return row as Profile;
    },
    onSuccess: (row) => {
      qc.setQueryData(["profiles", "me"], row);
    },
  });

  return (
    <ProfileContext.Provider value={{ profile: data, email, updateProfile: mutation.mutateAsync, saving: mutation.isPending }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile(): ProfileContextValue {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useProfile must be used inside ProfileProvider");
  return ctx;
}
