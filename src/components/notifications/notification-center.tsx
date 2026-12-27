"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, Check, Clock, X } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { useRows } from "@/lib/data/hooks";
import { getSupabase } from "@/lib/supabase/client";
import { relativeTime } from "@/lib/format";
import { cn, errorMessage, safeNextPath } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";
import type { AppNotification } from "@/types/db";

const POLL_MS = 60_000;

/** Keeps in-app reminders flowing while the app is open, even without any server cron configured. */
export function useReminderPolling() {
  const qc = useQueryClient();
  useEffect(() => {
    let stopped = false;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      const { data } = await getSupabase().rpc("generate_due_notifications");
      if (!stopped && typeof data === "number" && data > 0) qc.invalidateQueries({ queryKey: ["notifications"] });
    };
    tick();
    const id = setInterval(tick, POLL_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      stopped = true;
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [qc]);
}

export function NotificationBell({ dark }: { dark?: boolean }) {
  const [open, setOpen] = useState(false);
  const { data = [] } = useRows<AppNotification[]>(["notifications"], (sb) =>
    sb.from("notifications").select("id,kind,title,body,url,read_at,dismissed_at,created_at").is("dismissed_at", null).order("created_at", { ascending: false }).limit(50),
  );
  const unread = data.filter((n) => !n.read_at).length;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className={cn(
          "relative grid h-9 w-9 place-items-center rounded-xl transition-colors",
          dark ? "text-sidebar-text hover:bg-white/10" : "text-ink hover:bg-black/5",
        )}
      >
        <Bell className="h-[19px] w-[19px]" />
        {unread ? (
          <span className="absolute -top-0.5 -right-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-cal-lime px-1 text-[10.5px] font-bold text-black">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>
      <NotificationPanel open={open} onClose={() => setOpen(false)} items={data} />
    </>
  );
}

function NotificationPanel({ open, onClose, items }: { open: boolean; onClose: () => void; items: AppNotification[] }) {
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["notifications"] });

  const markRead = useMutation({
    mutationFn: async (ids: string[]) => {
      if (!ids.length) return;
      const { error } = await getSupabase().from("notifications").update({ read_at: new Date().toISOString() }).in("id", ids);
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: (e) => toast.error(errorMessage(e)),
  });
  const dismiss = useMutation({
    mutationFn: async (id: string) => {
      const now = new Date().toISOString();
      const { error } = await getSupabase().from("notifications").update({ dismissed_at: now, read_at: now }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: (e) => toast.error(errorMessage(e)),
  });
  const snooze = useMutation({
    mutationFn: async ({ id, minutes }: { id: string; minutes: number }) => {
      const { error } = await getSupabase().rpc("snooze_notification", { p_notification: id, p_minutes: minutes });
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      invalidate();
      toast.success(`Snoozed for ${v.minutes >= 60 ? `${v.minutes / 60} hour` : `${v.minutes} minutes`}`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const unreadIds = items.filter((n) => !n.read_at).map((n) => n.id);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Notifications"
      description="Reminders for tasks, events, classes, habits, water, your dog and bills."
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={() => { onClose(); router.push("/settings#notifications"); }}>
            Notification settings
          </Button>
          <Button size="sm" disabled={!unreadIds.length} onClick={() => markRead.mutate(unreadIds)}>
            <Check className="h-4 w-4" /> Mark all read
          </Button>
        </>
      }
    >
      {items.length === 0 ? (
        <EmptyState icon={BellOff} title="You're all caught up" description="Reminders you turn on will appear here at the right time." />
      ) : (
        <ul className="-mx-2 divide-y divide-line">
          {items.map((n) => (
            <li key={n.id} className="flex items-start gap-3 px-2 py-3">
              <span className={cn("mt-1.5 h-2 w-2 shrink-0 rounded-full", n.read_at ? "bg-transparent" : "bg-lavender-strong")} aria-hidden />
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                onClick={() => {
                  markRead.mutate([n.id]);
                  onClose();
                  router.push(safeNextPath(n.url, "/today"));
                }}
              >
                <p className={cn("text-[14.5px]", n.read_at ? "font-medium" : "font-semibold")}>{n.title}</p>
                {n.body ? <p className="text-[13px] text-muted">{n.body}</p> : null}
                <p className="mt-0.5 text-[12px] text-subtle">{relativeTime(n.created_at)}</p>
              </button>
              <div className="flex shrink-0 items-center gap-0.5">
                <button
                  type="button"
                  title="Snooze 10 minutes"
                  aria-label={`Snooze ${n.title} for 10 minutes`}
                  onClick={() => snooze.mutate({ id: n.id, minutes: 10 })}
                  className="rounded-lg p-1.5 text-muted hover:bg-black/5 hover:text-ink"
                >
                  <Clock className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  title="Snooze 1 hour"
                  aria-label={`Snooze ${n.title} for 1 hour`}
                  onClick={() => snooze.mutate({ id: n.id, minutes: 60 })}
                  className="rounded-lg px-1.5 py-1 text-[11px] font-bold text-muted hover:bg-black/5 hover:text-ink"
                >
                  1h
                </button>
                <button
                  type="button"
                  aria-label={`Dismiss ${n.title}`}
                  onClick={() => dismiss.mutate(n.id)}
                  className="rounded-lg p-1.5 text-muted hover:bg-black/5 hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
