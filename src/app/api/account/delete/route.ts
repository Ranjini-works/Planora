import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getAdminSupabase, getServerSupabase } from "@/lib/supabase/server";

async function listAll(admin: NonNullable<ReturnType<typeof getAdminSupabase>>, bucket: string, prefix: string): Promise<string[]> {
  const out: string[] = [];
  const { data } = await admin.storage.from(bucket).list(prefix, { limit: 1000 });
  for (const item of data ?? []) {
    const path = `${prefix}/${item.name}`;
    if (item.id === null) out.push(...(await listAll(admin, bucket, path)));
    else out.push(path);
  }
  return out;
}

/** Deletes the signed-in user's files and account. All rows cascade via auth.users foreign keys. */
export async function POST(request: NextRequest) {
  const parsed = z.object({ confirm: z.literal("DELETE") }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ message: "Confirmation missing" }, { status: 400 });
  const supabase = await getServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ message: "Not signed in" }, { status: 401 });
  const admin = getAdminSupabase();
  if (!admin) return NextResponse.json({ message: "Account deletion needs SUPABASE_SERVICE_ROLE_KEY on the server." }, { status: 503 });

  const uid = data.user.id;
  for (const bucket of ["memories", "avatars"]) {
    const files = await listAll(admin, bucket, uid);
    for (let i = 0; i < files.length; i += 100) await admin.storage.from(bucket).remove(files.slice(i, i + 100));
  }
  const { error } = await admin.auth.admin.deleteUser(uid);
  if (error) return NextResponse.json({ message: "Could not delete the account" }, { status: 500 });
  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
