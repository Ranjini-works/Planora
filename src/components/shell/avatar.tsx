"use client";

import { useProfile } from "@/lib/data/profile";
import { useSignedUrl } from "@/lib/storage";
import { initials } from "@/lib/utils";

export function Avatar({ size = 32 }: { size?: number }) {
  const { profile, email } = useProfile();
  const url = useSignedUrl("avatars", profile.avatar_path);
  const label = profile.display_name || email || "You";
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-lavender text-[12px] font-bold text-lavender-strong"
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      aria-hidden
    >
      {initials(label) || "B"}
    </span>
  );
}
