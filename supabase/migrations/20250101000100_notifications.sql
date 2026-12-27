-- Reminder generation.
-- generate_due_notifications() derives due reminders from source records (tasks, events, classes,
-- assignments, habits, water, pet care, bills, ad-hoc reminders) and inserts them into notifications.
-- Idempotency: every notification has a stable dedupe_key, unique per user, inserted with ON CONFLICT DO NOTHING.
-- Callers:
--   * the signed-in client (processes only auth.uid()) - keeps in-app reminders working without any cron;
--   * pg_cron / service role (processes every user) - needed for closed-app push delivery.

-- Week index rules must match src/lib/calculations/recurrence.ts (Sunday-based weeks).
create or replace function public.bloom_event_occurs_on(
  p_start_local date, p_freq text, p_interval integer, p_weekdays smallint[], p_until date, p_exdates date[], p_day date
) returns boolean language plpgsql immutable as $$
declare
  v_interval integer := greatest(coalesce(p_interval, 1), 1);
  v_weekdays smallint[];
  v_week_diff integer;
  v_month_diff integer;
begin
  if p_day < p_start_local then return false; end if;
  if p_until is not null and p_day > p_until then return false; end if;
  if p_exdates is not null and p_day = any(p_exdates) then return false; end if;
  if p_freq = 'none' then return p_day = p_start_local; end if;
  if p_freq = 'daily' then return ((p_day - p_start_local) % v_interval) = 0; end if;
  if p_freq = 'weekly' then
    v_weekdays := case when coalesce(array_length(p_weekdays, 1), 0) = 0
      then array[extract(dow from p_start_local)::smallint] else p_weekdays end;
    if not (extract(dow from p_day)::smallint = any(v_weekdays)) then return false; end if;
    v_week_diff := ((p_day - extract(dow from p_day)::integer) - (p_start_local - extract(dow from p_start_local)::integer)) / 7;
    return (v_week_diff % v_interval) = 0;
  end if;
  if p_freq = 'monthly' then
    if extract(day from p_day) <> extract(day from p_start_local) then return false; end if;
    v_month_diff := (extract(year from p_day)::integer - extract(year from p_start_local)::integer) * 12
      + (extract(month from p_day)::integer - extract(month from p_start_local)::integer);
    return (v_month_diff % v_interval) = 0;
  end if;
  if p_freq = 'yearly' then
    if extract(day from p_day) <> extract(day from p_start_local) or extract(month from p_day) <> extract(month from p_start_local) then
      return false;
    end if;
    return ((extract(year from p_day)::integer - extract(year from p_start_local)::integer) % v_interval) = 0;
  end if;
  return false;
end;
$$;

create or replace function public.bloom_in_quiet_hours(p_local time, p_start time, p_end time)
returns boolean language sql immutable as $$
  select case
    when p_start = p_end then false
    when p_start < p_end then p_local >= p_start and p_local < p_end
    else p_local >= p_start or p_local < p_end
  end;
$$;

create or replace function public.generate_due_notifications(p_user uuid default null)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_role text := coalesce(nullif(auth.role(), ''), current_user);
  p record;
  r record;
  v_tz text;
  v_now timestamptz := now();
  v_local timestamp;
  v_today date;
  v_push text;
  v_deliver timestamptz;
  v_count integer := 0;
  v_rows integer;
  v_lookback interval := interval '6 hours';
  v_fire timestamptz;
  v_due date;
  v_slot integer;
  v_total integer;
begin
  -- Authenticated callers may only generate their own reminders.
  if v_caller is not null then
    p_user := v_caller;
  elsif v_role not in ('service_role', 'postgres', 'supabase_admin') then
    raise exception 'not allowed';
  end if;

  for p in
    select * from public.profiles pr
    where (p_user is null or pr.id = p_user) and (pr.notify_in_app or pr.notify_push)
  loop
    v_tz := coalesce(nullif(p.time_zone, ''), 'Asia/Kolkata');
    begin
      v_local := v_now at time zone v_tz;
    exception when others then
      v_tz := 'Asia/Kolkata';
      v_local := v_now at time zone v_tz;
    end;
    v_today := v_local::date;
    v_push := case when p.notify_push then 'pending' else 'skipped' end;
    -- Quiet hours delay push delivery; the in-app notification is still recorded.
    if p.quiet_hours_enabled and public.bloom_in_quiet_hours(v_local::time, p.quiet_start, p.quiet_end) then
      v_deliver := ((case when v_local::time < p.quiet_end then v_today else v_today + 1 end) + p.quiet_end) at time zone v_tz;
    else
      v_deliver := v_now;
    end if;

    -- Tasks: due soon
    if p.notify_tasks then
      for r in
        select t.id, t.title, t.due_date,
          ((t.due_date + coalesce(t.due_time, time '09:00')) at time zone v_tz) as due_ts,
          t.reminder_minutes_before as lead
        from public.tasks t
        where t.user_id = p.id and t.due_date is not null and t.reminder_minutes_before is not null
          and t.status not in ('done', 'archived') and t.parent_id is null
          and t.due_date between v_today - 1 and v_today + 15
      loop
        v_fire := r.due_ts - make_interval(mins => r.lead);
        if v_fire <= v_now and v_fire > v_now - v_lookback then
          insert into public.notifications (user_id, kind, title, body, url, dedupe_key, push_status, deliver_after)
          values (p.id, 'task', 'Task due: ' || r.title,
            'Due ' || to_char(r.due_ts at time zone v_tz, 'Dy DD Mon, HH12:MI AM'),
            '/tasks?task=' || r.id, 'task:' || r.id || ':' || r.due_date || ':' || r.lead, v_push, v_deliver)
          on conflict (user_id, dedupe_key) do nothing;
          get diagnostics v_rows = row_count; v_count := v_count + v_rows;
        end if;
      end loop;

      -- Tasks: overdue (once per due date)
      for r in
        select t.id, t.title, t.due_date
        from public.tasks t
        where t.user_id = p.id and t.due_date is not null and t.due_date < v_today and t.due_date >= v_today - 3
          and t.status not in ('done', 'archived') and t.parent_id is null and t.reminder_minutes_before is not null
      loop
        insert into public.notifications (user_id, kind, title, body, url, dedupe_key, push_status, deliver_after)
        values (p.id, 'task', 'Overdue: ' || r.title, 'Was due ' || to_char(r.due_date, 'Dy DD Mon'),
          '/tasks?task=' || r.id, 'task-overdue:' || r.id || ':' || r.due_date, v_push, v_deliver)
        on conflict (user_id, dedupe_key) do nothing;
        get diagnostics v_rows = row_count; v_count := v_count + v_rows;
      end loop;
    end if;

    -- Calendar events (one-off and recurring occurrences today / tomorrow)
    if p.notify_events then
      for r in
        select e.id, e.title, e.start_at, e.all_day, e.reminder_minutes_before as lead, e.recurrence_freq,
          e.recurrence_interval, e.recurrence_weekdays, e.recurrence_until, e.recurrence_exdates,
          (e.start_at at time zone v_tz) as start_local
        from public.calendar_events e
        where e.user_id = p.id and e.reminder_minutes_before is not null and e.status = 'confirmed'
          and (e.recurrence_freq <> 'none' or e.start_at between v_now - interval '1 day' and v_now + interval '15 days')
      loop
        for v_slot in 0..1 loop
          v_due := v_today + v_slot;
          if public.bloom_event_occurs_on(r.start_local::date, r.recurrence_freq, r.recurrence_interval,
              r.recurrence_weekdays, r.recurrence_until, r.recurrence_exdates, v_due) then
            v_fire := ((v_due + (case when r.all_day then time '09:00' else r.start_local::time end)) at time zone v_tz)
              - make_interval(mins => r.lead);
            if v_fire <= v_now and v_fire > v_now - v_lookback then
              insert into public.notifications (user_id, kind, title, body, url, dedupe_key, push_status, deliver_after)
              values (p.id, 'event', r.title,
                case when r.all_day then 'All day, ' || to_char(v_due, 'Dy DD Mon')
                  else 'Starts ' || to_char(v_due + r.start_local::time, 'HH12:MI AM, Dy DD Mon') end,
                '/calendar?view=day&date=' || v_due || '&event=' || r.id,
                'event:' || r.id || ':' || v_due || ':' || r.lead, v_push, v_deliver)
              on conflict (user_id, dedupe_key) do nothing;
              get diagnostics v_rows = row_count; v_count := v_count + v_rows;
            end if;
          end if;
        end loop;
      end loop;
    end if;

    -- College classes
    if p.notify_classes then
      for r in
        select s.id as slot_id, s.start_time, s.room, sub.id as subject_id, sub.name
        from public.timetable_slots s
        join public.college_terms t on t.id = s.term_id
        join public.college_subjects sub on sub.id = s.subject_id
        where s.user_id = p.id and v_today between t.start_date and t.end_date
          and s.weekday = extract(dow from v_today)::smallint
          and (s.valid_from is null or v_today >= s.valid_from)
          and (s.valid_to is null or v_today <= s.valid_to)
          and not exists (
            select 1 from public.attendance_records a
            where a.user_id = p.id and a.subject_id = sub.id and a.session_date = v_today
              and a.start_time = s.start_time and a.status = 'cancelled')
      loop
        v_fire := ((v_today + r.start_time) at time zone v_tz) - make_interval(mins => p.class_lead_min);
        if v_fire <= v_now and v_fire > v_now - interval '2 hours' then
          insert into public.notifications (user_id, kind, title, body, url, dedupe_key, push_status, deliver_after)
          values (p.id, 'class', 'Class soon: ' || r.name,
            'At ' || to_char(v_today + r.start_time, 'HH12:MI AM') || coalesce(' in ' || r.room, ''),
            '/college', 'class:' || r.slot_id || ':' || v_today, v_push, v_deliver)
          on conflict (user_id, dedupe_key) do nothing;
          get diagnostics v_rows = row_count; v_count := v_count + v_rows;
        end if;
      end loop;
    end if;

    -- Assignments
    if p.notify_assignments then
      for r in
        select a.id, a.title, a.due_at, a.reminder_minutes_before as lead
        from public.assignments a
        where a.user_id = p.id and a.due_at is not null and a.reminder_minutes_before is not null
          and a.status in ('not_started', 'in_progress')
          and a.due_at between v_now - interval '1 day' and v_now + interval '15 days'
      loop
        v_fire := r.due_at - make_interval(mins => r.lead);
        if v_fire <= v_now and v_fire > v_now - v_lookback then
          insert into public.notifications (user_id, kind, title, body, url, dedupe_key, push_status, deliver_after)
          values (p.id, 'assignment', 'Assignment due: ' || r.title,
            'Due ' || to_char(r.due_at at time zone v_tz, 'Dy DD Mon, HH12:MI AM'),
            '/college?tab=assignments&assignment=' || r.id, 'assignment:' || r.id || ':' || r.due_at || ':' || r.lead,
            v_push, v_deliver)
          on conflict (user_id, dedupe_key) do nothing;
          get diagnostics v_rows = row_count; v_count := v_count + v_rows;
        end if;
      end loop;
    end if;

    -- Habits scheduled today, not yet completed
    if p.notify_habits then
      for r in
        select h.id, h.name, h.preferred_time
        from public.habits h
        where h.user_id = p.id and h.status = 'active' and h.reminder_enabled and h.preferred_time is not null
          and extract(dow from v_today)::smallint = any(h.weekdays) and h.start_date <= v_today
          and not exists (select 1 from public.habit_logs l where l.habit_id = h.id and l.log_date = v_today and l.completed)
      loop
        v_fire := (v_today + r.preferred_time) at time zone v_tz;
        if v_fire <= v_now and v_fire > v_now - v_lookback then
          insert into public.notifications (user_id, kind, title, body, url, dedupe_key, push_status, deliver_after)
          values (p.id, 'habit', 'Time for: ' || r.name, 'Tap to mark it done for today.',
            '/routines', 'habit:' || r.id || ':' || v_today, v_push, v_deliver)
          on conflict (user_id, dedupe_key) do nothing;
          get diagnostics v_rows = row_count; v_count := v_count + v_rows;
        end if;
      end loop;
    end if;

    -- Water: one reminder per interval slot inside the user's window, skipped once the goal is met
    if p.notify_water and v_local::time >= p.water_window_start and v_local::time <= p.water_window_end then
      select coalesce(sum(amount_ml), 0) into v_total from public.water_logs w where w.user_id = p.id and w.log_date = v_today;
      v_slot := floor(extract(epoch from (v_local::time - p.water_window_start)) / 60 / p.water_interval_min)::integer;
      if v_total < p.water_goal_ml and v_slot >= 1 then
        insert into public.notifications (user_id, kind, title, body, url, dedupe_key, push_status, deliver_after)
        values (p.id, 'water', 'Time for some water',
          v_total || ' of ' || p.water_goal_ml || ' ml so far today.', '/health',
          'water:' || v_today || ':' || v_slot, v_push, v_deliver)
        on conflict (user_id, dedupe_key) do nothing;
        get diagnostics v_rows = row_count; v_count := v_count + v_rows;
      end if;
    end if;

    -- Pet care: action due when last log + repeat interval has passed
    if p.notify_pet then
      for r in
        select a.id, a.name, pp.name as pet_name,
          coalesce((select max(l.logged_at) from public.pet_care_logs l where l.action_id = a.id), a.created_at) as last_at,
          a.repeat_every_min
        from public.pet_care_actions a
        join public.pet_profiles pp on pp.id = a.pet_id
        where a.user_id = p.id and a.reminder_enabled and a.repeat_every_min is not null
      loop
        v_fire := r.last_at + make_interval(mins => r.repeat_every_min);
        if v_fire <= v_now then
          insert into public.notifications (user_id, kind, title, body, url, dedupe_key, push_status, deliver_after)
          values (p.id, 'pet', r.pet_name || ': ' || r.name || ' time',
            'Last done ' || to_char(r.last_at at time zone v_tz, 'Dy HH12:MI AM'), '/dog',
            'pet:' || r.id || ':' || floor(extract(epoch from r.last_at)), v_push, v_deliver)
          on conflict (user_id, dedupe_key) do nothing;
          get diagnostics v_rows = row_count; v_count := v_count + v_rows;
        end if;
      end loop;
    end if;

    -- Bills approaching their due date this month (clamped to month length), until marked paid
    if p.notify_bills then
      for r in
        select b.id, b.name, b.amount_minor, b.reminder_days_before, b.last_paid_on,
          least(make_date(extract(year from v_today)::int, extract(month from v_today)::int, 1) + (b.due_day - 1),
                (date_trunc('month', v_today) + interval '1 month - 1 day')::date) as due_on
        from public.recurring_bills b
        where b.user_id = p.id and b.active
      loop
        if v_today between r.due_on - r.reminder_days_before and r.due_on
          and (r.last_paid_on is null or r.last_paid_on < date_trunc('month', r.due_on)::date)
          and v_local::time >= time '09:00' then
          insert into public.notifications (user_id, kind, title, body, url, dedupe_key, push_status, deliver_after)
          values (p.id, 'bill', 'Bill due: ' || r.name,
            'Due ' || to_char(r.due_on, 'Dy DD Mon'), '/finance?tab=bills',
            'bill:' || r.id || ':' || r.due_on, v_push, v_deliver)
          on conflict (user_id, dedupe_key) do nothing;
          get diagnostics v_rows = row_count; v_count := v_count + v_rows;
        end if;
      end loop;
    end if;

    -- Ad-hoc reminders and snoozes
    for r in
      select rm.id, rm.title, rm.body, rm.url from public.reminders rm
      where rm.user_id = p.id and rm.status = 'scheduled' and rm.fire_at <= v_now
      for update skip locked
    loop
      insert into public.notifications (user_id, kind, title, body, url, dedupe_key, push_status, deliver_after)
      values (p.id, 'reminder', r.title, r.body, coalesce(r.url, '/'), 'reminder:' || r.id, v_push, v_deliver)
      on conflict (user_id, dedupe_key) do nothing;
      get diagnostics v_rows = row_count; v_count := v_count + v_rows;
      update public.reminders set status = 'fired' where id = r.id;
    end loop;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.generate_due_notifications(uuid) from public, anon;
grant execute on function public.generate_due_notifications(uuid) to authenticated, service_role;

-- Snooze: creates an ad-hoc reminder and dismisses the original notification.
create or replace function public.snooze_notification(p_notification uuid, p_minutes integer)
returns uuid language plpgsql security invoker set search_path = public as $$
declare
  n public.notifications;
  v_id uuid;
begin
  if p_minutes < 5 or p_minutes > 1440 then raise exception 'invalid snooze'; end if;
  select * into n from public.notifications where id = p_notification and user_id = auth.uid();
  if not found then raise exception 'not found'; end if;
  insert into public.reminders (user_id, title, body, url, fire_at)
  values (auth.uid(), n.title, n.body, case when n.url like '/%' then n.url else '/' end, now() + make_interval(mins => p_minutes))
  returning id into v_id;
  update public.notifications set dismissed_at = now(), read_at = coalesce(read_at, now()) where id = n.id;
  return v_id;
end;
$$;
grant execute on function public.snooze_notification(uuid, integer) to authenticated;

-- Realtime for the notification centre (optional; the client also polls).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin
      alter publication supabase_realtime add table public.notifications;
    exception when duplicate_object then null;
    end;
  end if;
end;
$$;
