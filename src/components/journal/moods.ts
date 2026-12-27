import type { Mood } from "@/types/db";

export const MOODS: { value: Mood; label: string; emoji: string; tone: string }[] = [
  { value: "happy", label: "Happy", emoji: "😊", tone: "butter" },
  { value: "excited", label: "Excited", emoji: "🤩", tone: "peach" },
  { value: "calm", label: "Calm", emoji: "😌", tone: "sage" },
  { value: "okay", label: "Okay", emoji: "🙂", tone: "blue" },
  { value: "tired", label: "Tired", emoji: "😴", tone: "lavender" },
  { value: "stressed", label: "Stressed", emoji: "😣", tone: "rose" },
  { value: "sad", label: "Sad", emoji: "😢", tone: "blue" },
  { value: "angry", label: "Angry", emoji: "😠", tone: "rose" },
];

export function moodMeta(m: Mood | null | undefined) {
  return MOODS.find((x) => x.value === m);
}

export const JOURNAL_PROMPTS = [
  "What made you smile today?",
  "One thing you learned today…",
  "What are you grateful for right now?",
  "What drained your energy, and what restored it?",
  "Describe a small moment you want to remember.",
  "What would make tomorrow a good day?",
  "Who did you connect with today?",
  "What's on your mind that you haven't said out loud?",
];
