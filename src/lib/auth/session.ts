import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";
import { getServerSupabase } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { Profile } from "@/types/db";

/** Loads the signed-in user and their profile (creating the profile if the signup trigger has not run). */
export const requireSession = cache(async (): Promise<{ userId: string; email: string; profile: Profile }> => {
  if (!isSupabaseConfigured()) redirect("/setup");
  const supabase = await getServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/sign-in");

  let { data: profile } = await supabase.from("profiles").select("*").eq("id", data.user.id).maybeSingle();
  if (!profile) {
    const inserted = await supabase.from("profiles").insert({ id: data.user.id }).select("*").single();
    profile = inserted.data;
  }
  if (!profile) throw new Error("Profile could not be loaded. Have the database migrations been applied?");
  return { userId: data.user.id, email: data.user.email ?? "", profile: profile as Profile };
});
