-- Bloom initial schema
-- Every user-owned table has: user_id uuid not null default auth.uid() references auth.users on delete cascade,
-- RLS enabled, and four policies restricting rows to auth.uid().

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Applies the standard owner-only RLS policies and updated_at trigger to a table.
create or replace function public.bloom_secure_table(tbl text, has_updated_at boolean default true)
returns void language plpgsql as $$
begin
  execute format('alter table public.%I enable row level security', tbl);
  execute format('drop policy if exists "%s_select_own" on public.%I', tbl, tbl);
  execute format('drop policy if exists "%s_insert_own" on public.%I', tbl, tbl);
  execute format('drop policy if exists "%s_update_own" on public.%I', tbl, tbl);
  execute format('drop policy if exists "%s_delete_own" on public.%I', tbl, tbl);
  execute format('create policy "%s_select_own" on public.%I for select to authenticated using (user_id = (select auth.uid()))', tbl, tbl);
  execute format('create policy "%s_insert_own" on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', tbl, tbl);
  execute format('create policy "%s_update_own" on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', tbl, tbl);
  execute format('create policy "%s_delete_own" on public.%I for delete to authenticated using (user_id = (select auth.uid()))', tbl, tbl);
  execute format('create index if not exists %I on public.%I (user_id)', tbl || '_user_id_idx', tbl);
  if has_updated_at then
    execute format('drop trigger if exists %I on public.%I', tbl || '_updated_at', tbl);
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', tbl || '_updated_at', tbl);
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  avatar_path text,
  time_zone text not null default 'Asia/Kolkata',
  currency text not null default 'INR' check (char_length(currency) = 3),
  week_start smallint not null default 1 check (week_start in (0, 1)),
  theme text not null default 'light' check (theme in ('light', 'system', 'dark')),
  water_goal_ml integer not null default 2000 check (water_goal_ml between 250 and 10000),
  sleep_goal_min integer not null default 480 check (sleep_goal_min between 60 and 900),
  workout_goal_per_week smallint not null default 3 check (workout_goal_per_week between 0 and 21),
  steps_goal integer not null default 8000 check (steps_goal between 0 and 100000),
  attendance_target numeric(5,2) not null default 75 check (attendance_target between 0 and 100),
  on_duty_counts_as_present boolean not null default true,
  monthly_budget_minor bigint check (monthly_budget_minor is null or monthly_budget_minor >= 0),
  dashboard_widgets jsonb not null default '["summary","timeline","tasks","waiting","habits","college","health","dog","mood","calendar"]'::jsonb,
  notify_in_app boolean not null default true,
  notify_push boolean not null default false,
  notify_tasks boolean not null default true,
  notify_events boolean not null default true,
  notify_classes boolean not null default true,
  notify_assignments boolean not null default true,
  notify_habits boolean not null default true,
  notify_water boolean not null default false,
  notify_pet boolean not null default true,
  notify_bills boolean not null default true,
  water_interval_min integer not null default 120 check (water_interval_min between 30 and 480),
  water_window_start time not null default '09:00',
  water_window_end time not null default '21:00',
  class_lead_min integer not null default 10 check (class_lead_min between 0 and 240),
  quiet_hours_enabled boolean not null default false,
  quiet_start time not null default '22:00',
  quiet_end time not null default '07:00',
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "profiles_update_own" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Tasks
-- ---------------------------------------------------------------------------
create table if not exists public.task_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  color text not null default 'lavender',
  position integer not null default 0,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('task_lists');

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  list_id uuid references public.task_lists (id) on delete set null,
  parent_id uuid references public.tasks (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 300),
  description text check (char_length(description) <= 10000),
  due_date date,
  due_time time,
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'waiting', 'done', 'archived')),
  category text check (char_length(category) <= 60),
  tags text[] not null default '{}',
  waiting_on text check (char_length(waiting_on) <= 120),
  follow_up_date date,
  recurrence_freq text not null default 'none' check (recurrence_freq in ('none', 'daily', 'weekdays', 'weekly', 'monthly', 'custom')),
  recurrence_interval smallint not null default 1 check (recurrence_interval between 1 and 365),
  recurrence_weekdays smallint[] not null default '{}',
  recurrence_until date,
  reminder_minutes_before integer check (reminder_minutes_before is null or reminder_minutes_before between 0 and 20160),
  completed_at timestamptz,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('tasks');
create index if not exists tasks_user_due_idx on public.tasks (user_id, due_date);
create index if not exists tasks_user_status_idx on public.tasks (user_id, status);
create index if not exists tasks_parent_idx on public.tasks (parent_id);
create index if not exists tasks_list_idx on public.tasks (list_id);

-- ---------------------------------------------------------------------------
-- Calendar
-- ---------------------------------------------------------------------------
create table if not exists public.calendar_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  color text not null default 'lavender',
  is_visible boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name)
);
select public.bloom_secure_table('calendar_categories');

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id uuid references public.calendar_categories (id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  description text check (char_length(description) <= 10000),
  location text check (char_length(location) <= 200),
  url text check (char_length(url) <= 2000),
  color text,
  start_at timestamptz not null,
  end_at timestamptz not null,
  all_day boolean not null default false,
  status text not null default 'confirmed' check (status in ('confirmed', 'completed', 'cancelled')),
  recurrence_freq text not null default 'none' check (recurrence_freq in ('none', 'daily', 'weekly', 'monthly', 'yearly')),
  recurrence_interval smallint not null default 1 check (recurrence_interval between 1 and 365),
  recurrence_weekdays smallint[] not null default '{}',
  -- "after N occurrences" is converted to recurrence_until by the client so SQL and TS expand identically.
  recurrence_until date,
  recurrence_exdates date[] not null default '{}',
  reminder_minutes_before integer check (reminder_minutes_before is null or reminder_minutes_before between 0 and 20160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_at >= start_at)
);
select public.bloom_secure_table('calendar_events');
create index if not exists calendar_events_user_start_idx on public.calendar_events (user_id, start_at);
create index if not exists calendar_events_user_recurring_idx on public.calendar_events (user_id) where recurrence_freq <> 'none';

-- ---------------------------------------------------------------------------
-- Habits
-- ---------------------------------------------------------------------------
create table if not exists public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  icon text not null default 'sparkles',
  color text not null default 'sage',
  description text check (char_length(description) <= 500),
  target_type text not null default 'check' check (target_type in ('check', 'quantity')),
  target_value numeric(10,2) check (target_value is null or target_value > 0),
  unit text check (char_length(unit) <= 20),
  weekdays smallint[] not null default '{0,1,2,3,4,5,6}',
  preferred_time time,
  reminder_enabled boolean not null default false,
  status text not null default 'active' check (status in ('active', 'paused', 'archived')),
  start_date date not null default current_date,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('habits');

create table if not exists public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id uuid not null references public.habits (id) on delete cascade,
  log_date date not null,
  value numeric(10,2) not null default 1 check (value >= 0),
  completed boolean not null default true,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (habit_id, log_date)
);
select public.bloom_secure_table('habit_logs');
create index if not exists habit_logs_user_date_idx on public.habit_logs (user_id, log_date);

-- ---------------------------------------------------------------------------
-- College
-- ---------------------------------------------------------------------------
create table if not exists public.college_terms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  start_date date not null,
  end_date date not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date)
);
select public.bloom_secure_table('college_terms');

create table if not exists public.college_subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  term_id uuid not null references public.college_terms (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  code text check (char_length(code) <= 20),
  faculty text check (char_length(faculty) <= 120),
  color text not null default 'lavender',
  credits numeric(4,1) check (credits is null or credits >= 0),
  target_attendance numeric(5,2) check (target_attendance is null or target_attendance between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('college_subjects');
create index if not exists college_subjects_term_idx on public.college_subjects (term_id);

create table if not exists public.timetable_slots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  term_id uuid not null references public.college_terms (id) on delete cascade,
  subject_id uuid not null references public.college_subjects (id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null,
  room text check (char_length(room) <= 60),
  faculty text check (char_length(faculty) <= 120),
  valid_from date,
  valid_to date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);
select public.bloom_secure_table('timetable_slots');
create index if not exists timetable_slots_term_idx on public.timetable_slots (term_id, weekday);

-- Attendance keeps subject + date + start time so editing/deleting timetable slots never loses history.
create table if not exists public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid not null references public.college_subjects (id) on delete cascade,
  slot_id uuid references public.timetable_slots (id) on delete set null,
  session_date date not null,
  start_time time not null default '00:00',
  status text not null check (status in ('present', 'absent', 'on_duty', 'cancelled')),
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, subject_id, session_date, start_time)
);
select public.bloom_secure_table('attendance_records');
create index if not exists attendance_subject_date_idx on public.attendance_records (subject_id, session_date);

create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid references public.college_subjects (id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  description text check (char_length(description) <= 5000),
  due_at timestamptz,
  status text not null default 'not_started' check (status in ('not_started', 'in_progress', 'submitted', 'graded')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high', 'urgent')),
  link_url text check (char_length(link_url) <= 2000),
  reminder_minutes_before integer check (reminder_minutes_before is null or reminder_minutes_before between 0 and 20160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('assignments');
create index if not exists assignments_user_due_idx on public.assignments (user_id, due_at);

create table if not exists public.assessment_marks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid not null references public.college_subjects (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  scored numeric(8,2) not null check (scored >= 0),
  max_marks numeric(8,2) not null check (max_marks > 0),
  assessed_on date not null,
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (scored <= max_marks)
);
select public.bloom_secure_table('assessment_marks');

-- ---------------------------------------------------------------------------
-- Learning
-- ---------------------------------------------------------------------------
create table if not exists public.learning_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null default 'book' check (kind in ('book', 'podcast', 'article', 'course', 'other')),
  title text not null check (char_length(title) between 1 and 300),
  creator text check (char_length(creator) <= 200),
  url text check (char_length(url) <= 2000),
  cover_url text check (char_length(cover_url) <= 2000),
  status text not null default 'want' check (status in ('want', 'in_progress', 'completed', 'paused', 'dropped')),
  rating smallint check (rating is null or rating between 1 and 5),
  tags text[] not null default '{}',
  progress_current integer check (progress_current is null or progress_current >= 0),
  progress_total integer check (progress_total is null or progress_total > 0),
  started_on date,
  completed_on date,
  review text check (char_length(review) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('learning_items');

create table if not exists public.learning_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id uuid references public.learning_items (id) on delete cascade,
  title text not null default 'Notes' check (char_length(title) <= 200),
  content_md text not null default '' check (char_length(content_md) <= 200000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('learning_notes');

-- ---------------------------------------------------------------------------
-- Health
-- ---------------------------------------------------------------------------
create table if not exists public.water_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount_ml integer not null check (amount_ml between 1 and 5000),
  log_date date not null,
  logged_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
select public.bloom_secure_table('water_logs', false);
create index if not exists water_logs_user_date_idx on public.water_logs (user_id, log_date);

create table if not exists public.sleep_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sleep_date date not null,
  bedtime timestamptz not null,
  wake_time timestamptz not null,
  duration_min integer not null check (duration_min between 0 and 1440),
  quality smallint check (quality is null or quality between 1 and 5),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, sleep_date),
  check (wake_time > bedtime)
);
select public.bloom_secure_table('sleep_logs');

create table if not exists public.workout_types (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name)
);
select public.bloom_secure_table('workout_types');

create table if not exists public.workout_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_type text not null check (char_length(workout_type) between 1 and 40),
  performed_on date not null,
  start_time time,
  duration_min integer not null check (duration_min between 1 and 1440),
  intensity text check (intensity is null or intensity in ('easy', 'moderate', 'hard')),
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('workout_logs');
create index if not exists workout_logs_user_date_idx on public.workout_logs (user_id, performed_on);

create table if not exists public.step_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null,
  steps integer not null check (steps between 0 and 200000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, log_date)
);
select public.bloom_secure_table('step_logs');

-- ---------------------------------------------------------------------------
-- Finance (all amounts in integer minor units, e.g. paise)
-- ---------------------------------------------------------------------------
create table if not exists public.finance_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  kind text not null check (kind in ('expense', 'income')),
  color text not null default 'peach',
  monthly_budget_minor bigint check (monthly_budget_minor is null or monthly_budget_minor >= 0),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, kind, name)
);
select public.bloom_secure_table('finance_categories');

create table if not exists public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null check (kind in ('expense', 'income')),
  amount_minor bigint not null check (amount_minor > 0),
  occurred_on date not null,
  category_id uuid references public.finance_categories (id) on delete set null,
  description text not null check (char_length(description) between 1 and 200),
  note text check (char_length(note) <= 1000),
  bill_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('finance_transactions');
create index if not exists finance_tx_user_date_idx on public.finance_transactions (user_id, occurred_on);

create table if not exists public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  target_minor bigint not null check (target_minor > 0),
  target_date date,
  notes text check (char_length(notes) <= 1000),
  color text not null default 'sage',
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('savings_goals');

create table if not exists public.savings_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id uuid not null references public.savings_goals (id) on delete cascade,
  amount_minor bigint not null check (amount_minor <> 0),
  contributed_on date not null,
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);
select public.bloom_secure_table('savings_contributions', false);
create index if not exists savings_contrib_goal_idx on public.savings_contributions (goal_id, contributed_on);

create table if not exists public.recurring_bills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  amount_minor bigint not null check (amount_minor > 0),
  due_day smallint not null check (due_day between 1 and 31),
  category_id uuid references public.finance_categories (id) on delete set null,
  reminder_days_before smallint not null default 3 check (reminder_days_before between 0 and 30),
  active boolean not null default true,
  last_paid_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('recurring_bills');

alter table public.finance_transactions
  drop constraint if exists finance_transactions_bill_fk;
alter table public.finance_transactions
  add constraint finance_transactions_bill_fk foreign key (bill_id) references public.recurring_bills (id) on delete set null;

-- ---------------------------------------------------------------------------
-- Memories (image bytes live in the private "memories" storage bucket)
-- ---------------------------------------------------------------------------
create table if not exists public.memory_collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  description text check (char_length(description) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('memory_collections');

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  collection_id uuid references public.memory_collections (id) on delete set null,
  storage_path text not null,
  thumb_path text,
  width integer,
  height integer,
  title text check (char_length(title) <= 200),
  taken_on date not null default current_date,
  location text check (char_length(location) <= 200),
  people text check (char_length(people) <= 300),
  tags text[] not null default '{}',
  notes text check (char_length(notes) <= 5000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (split_part(storage_path, '/', 1) = user_id::text)
);
select public.bloom_secure_table('memories');
create index if not exists memories_user_taken_idx on public.memories (user_id, taken_on desc);

create table if not exists public.memory_boards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  background text not null default 'sky',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('memory_boards');

create table if not exists public.memory_board_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  board_id uuid not null references public.memory_boards (id) on delete cascade,
  kind text not null check (kind in ('photo', 'sticker', 'note')),
  memory_id uuid references public.memories (id) on delete cascade,
  content text check (char_length(content) <= 300),
  x numeric(6,2) not null default 10 check (x between -20 and 120),
  y numeric(6,2) not null default 10 check (y between -20 and 120),
  rotation numeric(5,2) not null default 0 check (rotation between -45 and 45),
  scale numeric(4,2) not null default 1 check (scale between 0.3 and 3),
  z integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('memory_board_items');
create index if not exists memory_board_items_board_idx on public.memory_board_items (board_id);

-- ---------------------------------------------------------------------------
-- Journal
-- ---------------------------------------------------------------------------
create table if not exists public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entry_date date not null,
  title text check (char_length(title) <= 200),
  mood text check (mood is null or mood in ('happy', 'excited', 'calm', 'okay', 'tired', 'stressed', 'sad', 'angry')),
  mood_note text check (char_length(mood_note) <= 300),
  content_md text not null default '' check (char_length(content_md) <= 200000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('journal_entries');
create index if not exists journal_user_date_idx on public.journal_entries (user_id, entry_date desc);

-- ---------------------------------------------------------------------------
-- Pet care
-- ---------------------------------------------------------------------------
create table if not exists public.pet_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  avatar_path text,
  breed text check (char_length(breed) <= 80),
  birthday date,
  notes text check (char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('pet_profiles');

create table if not exists public.pet_care_actions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pet_id uuid not null references public.pet_profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  icon text not null default 'heart',
  repeat_every_min integer check (repeat_every_min is null or repeat_every_min between 15 and 20160),
  daily_target smallint not null default 1 check (daily_target between 0 and 24),
  reminder_enabled boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (pet_id, name)
);
select public.bloom_secure_table('pet_care_actions');

create table if not exists public.pet_care_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  pet_id uuid not null references public.pet_profiles (id) on delete cascade,
  action_id uuid not null references public.pet_care_actions (id) on delete cascade,
  logged_at timestamptz not null default now(),
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now()
);
select public.bloom_secure_table('pet_care_logs', false);
create index if not exists pet_care_logs_action_idx on public.pet_care_logs (action_id, logged_at desc);

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
-- Ad-hoc reminders (user-created and snoozes). Source reminders (tasks, events, ...) are derived on the fly.
create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  body text check (char_length(body) <= 500),
  url text check (char_length(url) <= 500 and (url is null or url like '/%')),
  fire_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled', 'fired', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('reminders');
create index if not exists reminders_due_idx on public.reminders (fire_at) where status = 'scheduled';

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  url text,
  dedupe_key text not null,
  push_status text not null default 'pending' check (push_status in ('pending', 'sent', 'skipped', 'failed')),
  deliver_after timestamptz not null default now(),
  read_at timestamptz,
  dismissed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
alter table public.notifications enable row level security;
drop policy if exists "notifications_select_own" on public.notifications;
drop policy if exists "notifications_update_own" on public.notifications;
drop policy if exists "notifications_delete_own" on public.notifications;
create policy "notifications_select_own" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "notifications_update_own" on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "notifications_delete_own" on public.notifications for delete to authenticated using (user_id = (select auth.uid()));
create index if not exists notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index if not exists notifications_push_pending_idx on public.notifications (deliver_after) where push_status = 'pending';

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%'),
  p256dh text not null,
  auth text not null,
  user_agent text check (char_length(user_agent) <= 300),
  last_success_at timestamptz,
  failure_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('push_subscriptions');

create table if not exists public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  notification_id uuid not null references public.notifications (id) on delete cascade,
  subscription_id uuid references public.push_subscriptions (id) on delete set null,
  idempotency_key text not null unique,
  status text not null check (status in ('sent', 'failed', 'gone')),
  status_code integer,
  attempted_at timestamptz not null default now()
);
alter table public.notification_deliveries enable row level security;
drop policy if exists "notification_deliveries_select_own" on public.notification_deliveries;
create policy "notification_deliveries_select_own" on public.notification_deliveries for select to authenticated using (user_id = (select auth.uid()));
create index if not exists notification_deliveries_user_idx on public.notification_deliveries (user_id);

-- ---------------------------------------------------------------------------
-- New user bootstrap: profile + default configuration (no fabricated personal records)
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, nullif(coalesce(new.raw_user_meta_data ->> 'display_name', ''), ''))
  on conflict (id) do nothing;

  insert into public.calendar_categories (user_id, name, color, position) values
    (new.id, 'Personal', 'lavender', 0),
    (new.id, 'College', 'blue', 1),
    (new.id, 'Health', 'sage', 2),
    (new.id, 'Work', 'peach', 3),
    (new.id, 'Reminders', 'butter', 4)
  on conflict do nothing;

  insert into public.workout_types (user_id, name, position) values
    (new.id, 'Gym', 0), (new.id, 'Walk', 1), (new.id, 'Run', 2), (new.id, 'Yoga', 3),
    (new.id, 'Cycling', 4), (new.id, 'Sports', 5), (new.id, 'Swim', 6), (new.id, 'Other', 7)
  on conflict do nothing;

  insert into public.finance_categories (user_id, name, kind, color, position) values
    (new.id, 'Food', 'expense', 'peach', 0),
    (new.id, 'Travel', 'expense', 'blue', 1),
    (new.id, 'College', 'expense', 'lavender', 2),
    (new.id, 'Shopping', 'expense', 'butter', 3),
    (new.id, 'Subscriptions', 'expense', 'sage', 4),
    (new.id, 'Bills', 'expense', 'peach', 5),
    (new.id, 'Health', 'expense', 'sage', 6),
    (new.id, 'Other', 'expense', 'neutral', 7),
    (new.id, 'Allowance', 'income', 'sage', 0),
    (new.id, 'Salary', 'income', 'sage', 1),
    (new.id, 'Gift', 'income', 'lavender', 2),
    (new.id, 'Other', 'income', 'neutral', 3)
  on conflict do nothing;

  insert into public.task_lists (user_id, name, color, position) values
    (new.id, 'Personal', 'lavender', 0)
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Default care actions when a pet is created.
create or replace function public.handle_new_pet()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.pet_care_actions (user_id, pet_id, name, icon, daily_target, position) values
    (new.user_id, new.id, 'Feed', 'bone', 2, 0),
    (new.user_id, new.id, 'Water', 'droplet', 2, 1),
    (new.user_id, new.id, 'Walk', 'footprints', 2, 2),
    (new.user_id, new.id, 'Play', 'tennis', 1, 3),
    (new.user_id, new.id, 'Pet', 'heart', 1, 4),
    (new.user_id, new.id, 'Grooming', 'sparkles', 0, 5)
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_pet_created on public.pet_profiles;
create trigger on_pet_created after insert on public.pet_profiles
  for each row execute function public.handle_new_pet();

-- ---------------------------------------------------------------------------
-- Storage: private buckets, owner-only object paths "<uid>/..."
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('memories', 'memories', false, 15728640, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif']),
  ('avatars', 'avatars', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "bloom_private_select" on storage.objects;
drop policy if exists "bloom_private_insert" on storage.objects;
drop policy if exists "bloom_private_update" on storage.objects;
drop policy if exists "bloom_private_delete" on storage.objects;
create policy "bloom_private_select" on storage.objects for select to authenticated
  using (bucket_id in ('memories', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "bloom_private_insert" on storage.objects for insert to authenticated
  with check (bucket_id in ('memories', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "bloom_private_update" on storage.objects for update to authenticated
  using (bucket_id in ('memories', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "bloom_private_delete" on storage.objects for delete to authenticated
  using (bucket_id in ('memories', 'avatars') and (storage.foldername(name))[1] = (select auth.uid())::text);
