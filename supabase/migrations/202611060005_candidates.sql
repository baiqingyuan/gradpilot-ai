-- Automated candidates are unverified links; they are never public admissions facts.
create table public.source_candidates (
 id bigint generated always as identity primary key,
 source_key text not null,
 source_name text not null,
 source_url text not null,
 url text not null,
 title text not null check (char_length(title) between 6 and 240),
 discovered_at timestamptz not null default now(),
 status text not null default 'pending' check (status in ('pending','reviewed','dismissed')),
 unique(source_key, url)
);
create index source_candidates_recent on public.source_candidates (discovered_at desc);
alter table public.source_candidates enable row level security;
create policy source_candidates_admin_read on public.source_candidates for select to authenticated using (public.is_admin());
create policy source_candidates_admin_update on public.source_candidates for update to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.source_candidates from anon, authenticated;
grant select on public.source_candidates to authenticated;
-- Restrict administrators to status changes: candidate content remains collector-owned.
grant update(status) on public.source_candidates to authenticated;
grant select, insert on public.source_candidates to service_role;
grant usage, select on sequence public.source_candidates_id_seq to service_role;
