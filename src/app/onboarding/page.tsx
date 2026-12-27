import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth/session";
import { ProfileProvider } from "@/lib/data/profile";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";

export const dynamic = "force-dynamic";
export const metadata = { title: "Welcome" };

export default async function OnboardingPage() {
  const { profile, email } = await requireSession();
  if (profile.onboarded_at) redirect("/today");
  return (
    <ProfileProvider initial={profile} email={email}>
      <OnboardingFlow />
    </ProfileProvider>
  );
}
