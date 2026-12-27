"use client";

import { useQueryClient } from "@tanstack/react-query";
import { getSupabase } from "@/lib/supabase/client";
import { useRows } from "@/lib/data/hooks";
import { useToast } from "@/components/ui/toast";
import { errorMessage } from "@/lib/utils";
import type { WaterLog } from "@/types/db";

export function useWaterLogs(from: string, to: string) {
  return useRows<WaterLog[]>(["water_logs", from, to], (sb) => sb.from("water_logs").select("*").gte("log_date", from).lte("log_date", to).order("logged_at"));
}

/** Adds water for a local date. Shared by the dashboard and the health page. */
export function useAddWater() {
  const qc = useQueryClient();
  const toast = useToast();
  return async function addWater(amount: number, date: string) {
    if (!(amount > 0 && amount <= 5000)) {
      toast.error("Enter an amount between 1 and 5000 ml");
      return;
    }
    const { data, error } = await getSupabase().from("water_logs").insert({ amount_ml: Math.round(amount), log_date: date }).select("id").single();
    if (error) return toast.error(errorMessage(error));
    qc.invalidateQueries({ queryKey: ["water_logs"] });
    toast.success(`Added ${Math.round(amount)} ml`, {
      label: "Undo",
      onClick: async () => {
        await getSupabase().from("water_logs").delete().eq("id", data.id);
        qc.invalidateQueries({ queryKey: ["water_logs"] });
      },
    });
  };
}
