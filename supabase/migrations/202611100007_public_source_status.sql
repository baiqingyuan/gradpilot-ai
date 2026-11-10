-- Expose only non-sensitive status metadata for the fixed public source list.
-- Detailed monitor rows, response details and digests remain admin-only.
create index if not exists monitor_checks_changed_source_time
 on public.monitor_checks (source_key, checked_at desc) where status = 'changed';

create or replace function public.public_source_status()
returns table (source_key text, last_checked timestamptz, last_status text, last_changed timestamptz)
language sql stable security definer set search_path = ''
as $$
 with permitted(source_key) as (
  select unnest(array[
   'nju-masters-catalog','nju-masters-2027-pdf',
   'hit-masters-2027-page','hit-masters-2027-pdf',
   'nus-mcomp-fees','nus-mcomp-application','cmu-mscs-admissions',
   'stanford-cs-deadlines','sydney-mcs'
  ]::text[])
 )
 select p.source_key, latest.checked_at, latest.status, changed.checked_at
 from permitted p
 left join lateral (
  select m.checked_at,m.status from public.monitor_checks m
  where m.source_key=p.source_key order by m.checked_at desc,m.id desc limit 1
 ) latest on true
 left join lateral (
  select m.checked_at from public.monitor_checks m
  where m.source_key=p.source_key and m.status='changed'
  order by m.checked_at desc,m.id desc limit 1
 ) changed on true;
$$;
revoke all on function public.public_source_status() from public,anon,authenticated;
grant execute on function public.public_source_status() to anon,authenticated;
