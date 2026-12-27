import {
  Apple,
  BedDouble,
  Bike,
  BookOpen,
  Brain,
  Code,
  Coffee,
  Droplet,
  Dumbbell,
  Flower2,
  Footprints,
  GraduationCap,
  Heart,
  Languages,
  Leaf,
  Moon,
  Music,
  PenLine,
  Pill,
  Sparkles,
  Sun,
  type LucideIcon,
} from "lucide-react";

export const HABIT_ICONS: Record<string, { icon: LucideIcon; label: string }> = {
  sparkles: { icon: Sparkles, label: "Sparkles" },
  study: { icon: GraduationCap, label: "Study" },
  book: { icon: BookOpen, label: "Read" },
  gym: { icon: Dumbbell, label: "Gym" },
  walk: { icon: Footprints, label: "Walk" },
  water: { icon: Droplet, label: "Water" },
  sleep: { icon: Moon, label: "Sleep" },
  morning: { icon: Sun, label: "Morning" },
  mind: { icon: Brain, label: "Mind" },
  journal: { icon: PenLine, label: "Write" },
  music: { icon: Music, label: "Music" },
  heart: { icon: Heart, label: "Self-care" },
  food: { icon: Apple, label: "Eat well" },
  bike: { icon: Bike, label: "Cycle" },
  coffee: { icon: Coffee, label: "Coffee" },
  nature: { icon: Leaf, label: "Nature" },
  code: { icon: Code, label: "Code" },
  language: { icon: Languages, label: "Language" },
  flower: { icon: Flower2, label: "Flower" },
  rest: { icon: BedDouble, label: "Rest" },
  meds: { icon: Pill, label: "Medicine" },
};

export function habitIcon(key: string): LucideIcon {
  return HABIT_ICONS[key]?.icon ?? Sparkles;
}

/** Suggestions shown during onboarding. Never saved unless the user picks them. */
export const HABIT_SUGGESTIONS = [
  { name: "Study", icon: "study", color: "lavender" },
  { name: "Gym", icon: "gym", color: "peach" },
  { name: "Morning walk", icon: "walk", color: "sage" },
  { name: "Read 20 pages", icon: "book", color: "butter", target_type: "quantity" as const, target_value: 20, unit: "pages" },
  { name: "Journal", icon: "journal", color: "blue" },
  { name: "Meditate", icon: "mind", color: "mint" },
];
