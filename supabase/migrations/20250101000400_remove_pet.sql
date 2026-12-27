-- The dog-care module was removed from Planora.
-- generate_due_notifications() only touches pet tables when notify_pet is true, so disable it before dropping them.
update public.profiles set notify_pet = false where notify_pet;
alter table public.profiles alter column notify_pet set default false;

drop table if exists public.pet_care_logs;
drop table if exists public.pet_care_actions;
drop table if exists public.pet_profiles;
drop function if exists public.handle_new_pet();
