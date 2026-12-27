import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { ProfileProvider } from "@/lib/data/profile";
import { AppShell } from "@/components/shell/app-shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile, email } = await requireSession();
  if (!profile.onboarded_at) redirect("/onboarding");
  return (
    <ProfileProvider initial={profile} email={email}>
      <AppShell>{children}</AppShell>
    </ProfileProvider>
  );
}
