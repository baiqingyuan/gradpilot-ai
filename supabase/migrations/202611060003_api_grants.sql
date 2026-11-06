-- Explicit Data API grants for projects with automatic table exposure disabled.
grant usage on schema public to anon, authenticated;
grant select on public.programs, public.notices to anon, authenticated;
grant insert, update, delete on public.programs, public.notices to authenticated;
grant select, insert, update, delete on public.sources to authenticated;
grant select, insert, update, delete on public.profiles, public.favorites, public.tasks to authenticated;
-- public.admins intentionally has no direct Data API grants; RLS enforces row policies on all tables.
