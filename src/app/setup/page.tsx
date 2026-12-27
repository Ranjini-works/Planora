import { isSupabaseConfigured } from "@/lib/env";
import { branding } from "@/config/branding";
import { redirect } from "next/navigation";
import { BloomMark } from "@/components/shell/bloom-mark";

export const dynamic = "force-dynamic";

export default function SetupPage() {
  if (isSupabaseConfigured()) redirect("/today");
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col justify-center px-6 py-16">
      <BloomMark className="mb-8 h-12 w-12" />
      <p className="eyebrow mb-2">Setup needed</p>
      <h1 className="text-4xl font-bold tracking-tight">Connect {branding.name} to Supabase</h1>
      <p className="mt-3 text-muted">
        {branding.name} stores your data in your own Supabase project. Add the project URL and anon key, then restart the dev server.
      </p>
      <ol className="card mt-8 list-decimal space-y-3 p-6 pl-10 text-[15px]">
        <li>Create a project at supabase.com.</li>
        <li>
          Run the SQL files in <code className="rounded bg-surface-soft px-1.5">supabase/migrations</code> in order (SQL editor or{" "}
          <code className="rounded bg-surface-soft px-1.5">supabase db push</code>).
        </li>
        <li>
          Copy <code className="rounded bg-surface-soft px-1.5">.env.example</code> to{" "}
          <code className="rounded bg-surface-soft px-1.5">.env.local</code> and set{" "}
          <code className="rounded bg-surface-soft px-1.5">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code className="rounded bg-surface-soft px-1.5">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>.
        </li>
        <li>Restart with <code className="rounded bg-surface-soft px-1.5">npm run dev</code>. The full guide is in README.md.</li>
      </ol>
    </main>
  );
}
