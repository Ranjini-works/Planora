import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getAdminSupabase, getServerSupabase } from "@/lib/supabase/server";

const schema = z.object({
  subscription: z.object({
    endpoint: z.string().url().startsWith("https://").max(1000),
    keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }),
  }),
  userAgent: z.string().max(300).optional(),
});

export async function POST(request: NextRequest) {
  const supabase = await getServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ message: "Not signed in" }, { status: 401 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: "Invalid subscription" }, { status: 400 });
  const { subscription, userAgent } = parsed.data;

  // A browser endpoint belongs to one account at a time; clear a previous owner on shared devices.
  const admin = getAdminSupabase();
  if (admin) await admin.from("push_subscriptions").delete().eq("endpoint", subscription.endpoint).neq("user_id", data.user.id);

  const { error } = await supabase
    .from("push_subscriptions")
    .upsert({ endpoint: subscription.endpoint, p256dh: subscription.keys.p256dh, auth: subscription.keys.auth, user_agent: userAgent ?? null, failure_count: 0 }, { onConflict: "endpoint" });
  if (error) return NextResponse.json({ message: "Could not save subscription" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
