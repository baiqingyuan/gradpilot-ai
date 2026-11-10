-- Only public status metadata for explicitly permitted sources; raw checks stay private.
-- Requires the monitor_checks table from 202611060004_monitor.sql.
create index if not exists monitor_checks_changed_source_time
 on public.monitor_checks (source_key, checked_at desc) where status = 'changed';
create or replace function public.public_source_status_v3()
returns table (source_key text, last_checked timestamptz, last_status text, last_changed timestamptz)
language sql stable security definer set search_path = ''
as $$
 with permitted(source_key) as (
  select unnest(array[
   'nju-masters-catalog','nju-masters-2027-pdf','hit-masters-2027-page','hit-masters-2027-pdf',
   'nus-mcomp-fees','nus-mcomp-application','cmu-mscs-admissions','stanford-cs-deadlines','sydney-mcs',
   'bnu-2027-index','sdu-recommend-2027','ustb-recommend-2027','gzhu-recommend-2027','ncepu-recommend-2027','swu-recommend-2027'
  ]::text[])
  union all
  select 'bnu-2027-dept-' || code from unnest(array['001','002','003','004','005','006','009','010','011','012','015','019','022','023','026','029','030','034','035','036','037','038','039','040','042','043','045','046','047','048','050','051','052']::text[]) as code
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
revoke all on function public.public_source_status_v3() from public,anon,authenticated;
grant execute on function public.public_source_status_v3() to anon,authenticated;
