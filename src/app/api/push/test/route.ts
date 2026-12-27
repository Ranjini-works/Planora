import { NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/supabase/server";
import { sendWebPush, webPushConfigured } from "@/lib/notifications/push-server";

export async function POST() {
  const supabase = await getServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ message: "Not signed in" }, { status: 401 });
  if (!webPushConfigured()) return NextResponse.json({ message: "Push is not configured on the server (VAPID keys missing)." }, { status: 503 });

  const { data: subs } = await supabase.from("push_subscriptions").select("id,endpoint,p256dh,auth");
  if (!subs?.length) return NextResponse.json({ message: "No devices are subscribed yet." }, { status: 404 });
  let sent = 0;
  for (const s of subs) {
    const r = await sendWebPush(s, { title: "Planora test notification", body: "Push notifications are working on this device.", url: "/settings#notifications", tag: "bloom-test" });
    if (r.ok) {
      sent += 1;
      await supabase.from("push_subscriptions").update({ last_success_at: new Date().toISOString(), failure_count: 0 }).eq("id", s.id);
    } else if (r.status === 404 || r.status === 410) {
      await supabase.from("push_subscriptions").delete().eq("id", s.id);
    }
  }
  return NextResponse.json({ message: sent ? `Sent to ${sent} device${sent === 1 ? "" : "s"}.` : "Sending failed. Try re-enabling push." }, { status: sent ? 200 : 502 });
}
