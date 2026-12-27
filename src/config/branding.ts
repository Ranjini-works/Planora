/** Central product identity. Rename the app here. */
export const branding = {
  name: "Planora",
  shortName: "Planora",
  tagline: "Your personal life planner",
  description: "A calm, private place to plan your days, track habits, college, health, money, memories and more.",
  themeColor: "#292622",
  backgroundColor: "#F7F4EE",
} as const;

/** Upload limits for memories (keep in sync with the storage bucket limits in the migration). */
export const uploadLimits = {
  maxImageBytes: 15 * 1024 * 1024,
  maxFilesPerBatch: 20,
  acceptedImageTypes: ["image/jpeg", "image/png", "image/webp", "image/gif", "image/heic", "image/heif"],
  thumbnailMaxSize: 640,
  fullMaxSize: 2400,
} as const;

export const TONES = ["lavender", "sage", "peach", "butter", "blue", "rose", "mint", "neutral"] as const;
export type Tone = (typeof TONES)[number];

export function toneClass(tone: string | null | undefined): string {
  return `tone-${(TONES as readonly string[]).includes(tone ?? "") ? tone : "neutral"}`;
}
