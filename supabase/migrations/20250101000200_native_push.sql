-- Native (Expo / APNs) push tokens for the iOS app. Web Push subscriptions stay in push_subscriptions.
create table if not exists public.device_push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  token text not null unique check (char_length(token) between 10 and 300),
  platform text not null default 'ios' check (platform in ('ios', 'android')),
  device_name text check (char_length(device_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
select public.bloom_secure_table('device_push_tokens');

-- Lets a token move to whichever account is signed in on that phone.
create or replace function public.register_device_push_token(p_token text, p_platform text, p_device text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if p_platform not in ('ios', 'android') then raise exception 'invalid platform'; end if;
  insert into public.device_push_tokens (user_id, token, platform, device_name)
  values (auth.uid(), p_token, p_platform, left(p_device, 120))
  on conflict (token) do update set user_id = auth.uid(), platform = excluded.platform, device_name = excluded.device_name, updated_at = now();
end;
$$;
revoke all on function public.register_device_push_token(text, text, text) from public, anon;
grant execute on function public.register_device_push_token(text, text, text) to authenticated;
