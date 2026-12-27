import {
  BookOpen,
  CalendarDays,
  GraduationCap,
  HeartPulse,
  Images,
  LayoutGrid,
  ListChecks,
  NotebookPen,
  PiggyBank,
  Repeat,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Daily",
    items: [
      { href: "/today", label: "Today", icon: LayoutGrid },
      { href: "/calendar", label: "Calendar", icon: CalendarDays },
      { href: "/tasks", label: "Tasks", icon: ListChecks },
      { href: "/routines", label: "Routines", icon: Repeat },
    ],
  },
  {
    label: "Life",
    items: [
      { href: "/college", label: "College", icon: GraduationCap },
      { href: "/learning", label: "Learning", icon: BookOpen },
      { href: "/health", label: "Health", icon: HeartPulse },
      { href: "/finance", label: "Finance", icon: PiggyBank },
    ],
  },
  {
    label: "Personal",
    items: [
      { href: "/memories", label: "Memories", icon: Images },
      { href: "/journal", label: "Journal", icon: NotebookPen },
    ],
  },
];

export const SETTINGS_ITEM: NavItem = { href: "/settings", label: "Settings", icon: Settings };

/** Bottom navigation on mobile; everything else lives under "More". */
export const MOBILE_PRIMARY = ["/today", "/calendar", "/tasks", "/routines"];

export const ALL_NAV_ITEMS: NavItem[] = [...NAV_GROUPS.flatMap((g) => g.items), SETTINGS_ITEM];
