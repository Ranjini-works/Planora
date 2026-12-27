/** Row types mirroring supabase/migrations. Keep in sync when the schema changes. */

export type Uuid = string;
export type DateKey = string; // YYYY-MM-DD
export type TimeStr = string; // HH:MM[:SS]
export type Timestamp = string; // ISO

export interface Profile {
  id: Uuid;
  display_name: string | null;
  avatar_path: string | null;
  time_zone: string;
  currency: string;
  week_start: 0 | 1;
  theme: "light" | "system" | "dark";
  water_goal_ml: number;
  sleep_goal_min: number;
  workout_goal_per_week: number;
  steps_goal: number;
  attendance_target: number;
  on_duty_counts_as_present: boolean;
  monthly_budget_minor: number | null;
  dashboard_widgets: string[];
  notify_in_app: boolean;
  notify_push: boolean;
  notify_tasks: boolean;
  notify_events: boolean;
  notify_classes: boolean;
  notify_assignments: boolean;
  notify_habits: boolean;
  notify_water: boolean;
  notify_bills: boolean;
  water_interval_min: number;
  water_window_start: TimeStr;
  water_window_end: TimeStr;
  class_lead_min: number;
  quiet_hours_enabled: boolean;
  quiet_start: TimeStr;
  quiet_end: TimeStr;
  onboarded_at: Timestamp | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export type Priority = "low" | "normal" | "high" | "urgent";
export type TaskStatus = "not_started" | "in_progress" | "waiting" | "done" | "archived";
export type TaskFreq = "none" | "daily" | "weekdays" | "weekly" | "monthly" | "custom";

export interface TaskList {
  id: Uuid;
  user_id: Uuid;
  name: string;
  color: string;
  position: number;
  archived: boolean;
  created_at: Timestamp;
}

export interface Task {
  id: Uuid;
  user_id: Uuid;
  list_id: Uuid | null;
  parent_id: Uuid | null;
  title: string;
  description: string | null;
  due_date: DateKey | null;
  due_time: TimeStr | null;
  priority: Priority;
  status: TaskStatus;
  category: string | null;
  tags: string[];
  waiting_on: string | null;
  follow_up_date: DateKey | null;
  recurrence_freq: TaskFreq;
  recurrence_interval: number;
  recurrence_weekdays: number[];
  recurrence_until: DateKey | null;
  reminder_minutes_before: number | null;
  completed_at: Timestamp | null;
  position: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface CalendarCategory {
  id: Uuid;
  name: string;
  color: string;
  is_visible: boolean;
  position: number;
}

export type EventFreq = "none" | "daily" | "weekly" | "monthly" | "yearly";

export interface CalendarEvent {
  id: Uuid;
  user_id: Uuid;
  category_id: Uuid | null;
  title: string;
  description: string | null;
  location: string | null;
  url: string | null;
  color: string | null;
  start_at: Timestamp;
  end_at: Timestamp;
  all_day: boolean;
  status: "confirmed" | "completed" | "cancelled";
  recurrence_freq: EventFreq;
  recurrence_interval: number;
  recurrence_weekdays: number[];
  recurrence_until: DateKey | null;
  recurrence_exdates: DateKey[];
  reminder_minutes_before: number | null;
  created_at: Timestamp;
}

export interface Habit {
  id: Uuid;
  name: string;
  icon: string;
  color: string;
  description: string | null;
  target_type: "check" | "quantity";
  target_value: number | null;
  unit: string | null;
  weekdays: number[];
  preferred_time: TimeStr | null;
  reminder_enabled: boolean;
  status: "active" | "paused" | "archived";
  start_date: DateKey;
  position: number;
  created_at: Timestamp;
}

export interface HabitLog {
  id: Uuid;
  habit_id: Uuid;
  log_date: DateKey;
  value: number;
  completed: boolean;
  note: string | null;
}

export interface CollegeTerm {
  id: Uuid;
  name: string;
  start_date: DateKey;
  end_date: DateKey;
  is_current: boolean;
}

export interface CollegeSubject {
  id: Uuid;
  term_id: Uuid;
  name: string;
  code: string | null;
  faculty: string | null;
  color: string;
  credits: number | null;
  target_attendance: number | null;
}

export interface TimetableSlot {
  id: Uuid;
  term_id: Uuid;
  subject_id: Uuid;
  weekday: number;
  start_time: TimeStr;
  end_time: TimeStr;
  room: string | null;
  faculty: string | null;
  valid_from: DateKey | null;
  valid_to: DateKey | null;
}

export type AttendanceStatus = "present" | "absent" | "on_duty" | "cancelled";

export interface AttendanceRecord {
  id: Uuid;
  subject_id: Uuid;
  slot_id: Uuid | null;
  session_date: DateKey;
  start_time: TimeStr;
  status: AttendanceStatus;
  note: string | null;
}

export type AssignmentStatus = "not_started" | "in_progress" | "submitted" | "graded";

export interface Assignment {
  id: Uuid;
  subject_id: Uuid | null;
  title: string;
  description: string | null;
  due_at: Timestamp | null;
  status: AssignmentStatus;
  priority: Priority;
  link_url: string | null;
  reminder_minutes_before: number | null;
  created_at: Timestamp;
}

export interface AssessmentMark {
  id: Uuid;
  subject_id: Uuid;
  name: string;
  scored: number;
  max_marks: number;
  assessed_on: DateKey;
  note: string | null;
}

export type LearningKind = "book" | "podcast" | "article" | "course" | "other";
export type LearningStatus = "want" | "in_progress" | "completed" | "paused" | "dropped";

export interface LearningItem {
  id: Uuid;
  kind: LearningKind;
  title: string;
  creator: string | null;
  url: string | null;
  cover_url: string | null;
  status: LearningStatus;
  rating: number | null;
  tags: string[];
  progress_current: number | null;
  progress_total: number | null;
  started_on: DateKey | null;
  completed_on: DateKey | null;
  review: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface LearningNote {
  id: Uuid;
  item_id: Uuid | null;
  title: string;
  content_md: string;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface WaterLog {
  id: Uuid;
  amount_ml: number;
  log_date: DateKey;
  logged_at: Timestamp;
}

export interface SleepLog {
  id: Uuid;
  sleep_date: DateKey;
  bedtime: Timestamp;
  wake_time: Timestamp;
  duration_min: number;
  quality: number | null;
  note: string | null;
}

export interface WorkoutType {
  id: Uuid;
  name: string;
  position: number;
}

export interface WorkoutLog {
  id: Uuid;
  workout_type: string;
  performed_on: DateKey;
  start_time: TimeStr | null;
  duration_min: number;
  intensity: "easy" | "moderate" | "hard" | null;
  notes: string | null;
}

export interface StepLog {
  id: Uuid;
  log_date: DateKey;
  steps: number;
}

export interface FinanceCategory {
  id: Uuid;
  name: string;
  kind: "expense" | "income";
  color: string;
  monthly_budget_minor: number | null;
  position: number;
}

export interface FinanceTransaction {
  id: Uuid;
  kind: "expense" | "income";
  amount_minor: number;
  occurred_on: DateKey;
  category_id: Uuid | null;
  description: string;
  note: string | null;
  bill_id: Uuid | null;
  created_at: Timestamp;
}

export interface SavingsGoal {
  id: Uuid;
  name: string;
  target_minor: number;
  target_date: DateKey | null;
  notes: string | null;
  color: string;
  archived: boolean;
  created_at: Timestamp;
}

export interface SavingsContribution {
  id: Uuid;
  goal_id: Uuid;
  amount_minor: number;
  contributed_on: DateKey;
  note: string | null;
  created_at: Timestamp;
}

export interface RecurringBill {
  id: Uuid;
  name: string;
  amount_minor: number;
  due_day: number;
  category_id: Uuid | null;
  reminder_days_before: number;
  active: boolean;
  last_paid_on: DateKey | null;
}

export interface MemoryCollection {
  id: Uuid;
  name: string;
  description: string | null;
  created_at: Timestamp;
}

export interface Memory {
  id: Uuid;
  user_id: Uuid;
  collection_id: Uuid | null;
  storage_path: string;
  thumb_path: string | null;
  width: number | null;
  height: number | null;
  title: string | null;
  taken_on: DateKey;
  location: string | null;
  people: string | null;
  tags: string[];
  notes: string | null;
  created_at: Timestamp;
}

export interface MemoryBoard {
  id: Uuid;
  name: string;
  background: string;
  created_at: Timestamp;
}

export interface MemoryBoardItem {
  id: Uuid;
  board_id: Uuid;
  kind: "photo" | "sticker" | "note";
  memory_id: Uuid | null;
  content: string | null;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  z: number;
}

export type Mood = "happy" | "excited" | "calm" | "okay" | "tired" | "stressed" | "sad" | "angry";

export interface JournalEntry {
  id: Uuid;
  entry_date: DateKey;
  title: string | null;
  mood: Mood | null;
  mood_note: string | null;
  content_md: string;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface PetProfile {
  id: Uuid;
  name: string;
  avatar_path: string | null;
  breed: string | null;
  birthday: DateKey | null;
  notes: string | null;
}

export interface PetCareAction {
  id: Uuid;
  pet_id: Uuid;
  name: string;
  icon: string;
  repeat_every_min: number | null;
  daily_target: number;
  reminder_enabled: boolean;
  position: number;
}

export interface PetCareLog {
  id: Uuid;
  pet_id: Uuid;
  action_id: Uuid;
  logged_at: Timestamp;
  note: string | null;
}

export interface Reminder {
  id: Uuid;
  title: string;
  body: string | null;
  url: string | null;
  fire_at: Timestamp;
  status: "scheduled" | "fired" | "cancelled";
}

export interface AppNotification {
  id: Uuid;
  kind: string;
  title: string;
  body: string | null;
  url: string | null;
  read_at: Timestamp | null;
  dismissed_at: Timestamp | null;
  created_at: Timestamp;
}

export interface PushSubscriptionRow {
  id: Uuid;
  endpoint: string;
  user_agent: string | null;
  last_success_at: Timestamp | null;
  failure_count: number;
  created_at: Timestamp;
}
