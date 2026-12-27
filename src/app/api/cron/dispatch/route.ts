import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { getAdminSupabase } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env.server";
import { sendExpoPush, sendWebPush, webPushConfigured } from "@/lib/notifications/push-server";
import { deliveryKey } from "@/lib/calculations/reminders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorised(request: NextRequest): boolean {
  const header = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${serverEnv.cronSecret}`;
  if (!serverEnv.cronSecret || header.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(header), Buffer.from(expected));
}

/**
 * Scheduled delivery (call every 5 minutes from pg_cron + pg_net or any scheduler):
 * 1. generate_due_notifications() for every user (idempotent dedupe keys)
 * 2. atomically claim pending notifications, send Web Push + Expo push, record deliveries
 */
async function handle(request: NextRequest) {
  if (!authorised(request)) return NextResponse.json({ message: "Unauthorised" }, { status: 401 });
  const admin = getAdminSupabase();
  if (!admin) return NextResponse.json({ message: "SUPABASE_SERVICE_ROLE_KEY is not set" }, { status: 503 });

  const { data: generated, error: genError } = await admin.rpc("generate_due_notifications", { p_user: null });
  if (genError) return NextResponse.json({ message: "Generation failed" }, { status: 500 });

  // Stale reminders (older than 12h) are not pushed.
  await admin.from("notifications").update({ push_status: "skipped" }).eq("push_status", "pending").lt("created_at", new Date(Date.now() - 12 * 3600_000).toISOString());

  // Claim: flipping pending -> sent first means overlapping runs never send the same notification twice.
  const { data: claimed } = await admin
    .from("notifications")
    .update({ push_status: "sent" })
    .eq("push_status", "pending")
    .lte("deliver_after", new Date().toISOString())
    .is("read_at", null)
    .select("id,user_id,title,body,url")
    .limit(500);

  let sent = 0;
  for (const n of claimed ?? []) {
    let delivered = false;
    const payload = { title: n.title, body: n.body, url: n.url, tag: n.id };

    if (webPushConfigured()) {
      const { data: subs } = await admin.from("push_subscriptions").select("id,endpoint,p256dh,auth").eq("user_id", n.user_id);
      for (const s of subs ?? []) {
        const key = deliveryKey(n.id, s.id);
        const { error: dup } = await admin.from("notification_deliveries").insert({ user_id: n.user_id, notification_id: n.id, subscription_id: s.id, idempotency_key: key, status: "sent" });
        if (dup) continue; // already attempted
        const r = await sendWebPush(s, payload);
        if (r.ok) {
          delivered = true;
          await admin.from("push_subscriptions").update({ last_success_at: new Date().toISOString(), failure_count: 0 }).eq("id", s.id);
        } else {
          await admin.from("notification_deliveries").update({ status: r.status === 404 || r.status === 410 ? "gone" : "failed", status_code: r.status }).eq("idempotency_key", key);
          if (r.status === 404 || r.status === 410) await admin.from("push_subscriptions").delete().eq("id", s.id);
        }
      }
    }

    const { data: tokens } = await admin.from("device_push_tokens").select("id,token").eq("user_id", n.user_id);
    const fresh: { id: string; token: string }[] = [];
    for (const t of tokens ?? []) {
      const { error: dup } = await admin.from("notification_deliveries").insert({ user_id: n.user_id, notification_id: n.id, idempotency_key: `${n.id}:expo:${t.id}`, status: "sent" });
      if (!dup) fresh.push(t);
    }
    const results = await sendExpoPush(fresh.map((t) => t.token), payload);
    for (const r of results) {
      const t = fresh.find((x) => x.token === r.token)!;
      if (r.ok) delivered = true;
      else await admin.from("notification_deliveries").update({ status: r.gone ? "gone" : "failed" }).eq("idempotency_key", `${n.id}:expo:${t.id}`);
      if (r.gone) await admin.from("device_push_tokens").delete().eq("id", t.id);
    }

    if (delivered) sent += 1;
    else await admin.from("notifications").update({ push_status: "failed" }).eq("id", n.id);
  }

  return NextResponse.json({ generated, claimed: claimed?.length ?? 0, sent });
}

export const GET = handle;
export const POST = handle;
