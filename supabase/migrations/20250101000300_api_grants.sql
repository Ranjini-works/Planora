-- Newer Supabase projects do not auto-grant table privileges to API roles.
-- Signed-in users get CRUD on public tables; Row Level Security still restricts every row to its owner.
-- The anon role gets nothing (every Bloom page requires sign-in).
grant usage on schema public to authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Notification delivery history is written only by the server.
revoke insert, update, delete on public.notification_deliveries from authenticated;
-- Notifications are created by generate_due_notifications (security definer), not directly by clients.
revoke insert on public.notifications from authenticated;

alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public grant all on tables to service_role;
