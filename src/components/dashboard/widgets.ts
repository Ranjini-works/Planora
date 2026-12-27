export const DASHBOARD_WIDGETS = [
  { id: "summary", label: "At a glance" },
  { id: "tasks", label: "This week's priorities" },
  { id: "waiting", label: "Waiting on others" },
  { id: "habits", label: "Routines and habits" },
  { id: "college", label: "College" },
  { id: "health", label: "Water & health" },
  { id: "mood", label: "Mood check-in" },
  { id: "calendar", label: "Mini calendar" },
  { id: "timeline", label: "Today's timeline" },
] as const;

export type WidgetId = (typeof DASHBOARD_WIDGETS)[number]["id"];
export const DEFAULT_WIDGETS: WidgetId[] = DASHBOARD_WIDGETS.map((w) => w.id);

export function normaliseWidgets(list: unknown): WidgetId[] {
  if (!Array.isArray(list)) return DEFAULT_WIDGETS;
  const valid = new Set<string>(DEFAULT_WIDGETS);
  return list.filter((x): x is WidgetId => typeof x === "string" && valid.has(x));
}
