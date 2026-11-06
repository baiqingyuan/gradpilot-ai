-- Collector records metadata only; a detected change is not a verified announcement.
create table public.monitor_checks (
 id bigint generated always as identity primary key,
 source_key text not null,
 source_name text not null,
 source_url text not null,
 checked_at timestamptz not null default now(),
 status text not null check (status in ('baseline','unchanged','changed','blocked','error')),
 digest text,
 detail text,
 constraint digest_length check (digest is null or length(digest)=64)
);
create index monitor_checks_source_time on public.monitor_checks (source_key, checked_at desc);
alter table public.monitor_checks enable row level security;
create policy monitor_checks_admin_read on public.monitor_checks for select to authenticated using (public.is_admin());
revoke all on public.monitor_checks from anon, authenticated;
grant select on public.monitor_checks to authenticated;
grant select, insert on public.monitor_checks to service_role;
grant usage, select on sequence public.monitor_checks_id_seq to service_role;
