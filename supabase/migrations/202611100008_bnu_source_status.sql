-- Public status for a fixed list of BNU pages. Raw monitor data remains private.
-- Requires 202611100007_public_source_status.sql.
create or replace function public.public_source_status_v2()
returns table (source_key text, last_checked timestamptz, last_status text, last_changed timestamptz)
language sql stable security definer set search_path = ''
as $$
 with permitted(source_key) as (
  select 'bnu-2027-index'::text
  union all
  select 'bnu-2027-dept-' || code from unnest(array['001','002','003','004','005','006','009','010','011','012','015','019','022','023','026','029','030','034','035','036','037','038','039','040','042','043','045','046','047','048','050','051','052']::text[]) as code
 ), bnu as (
  select p.source_key, latest.checked_at as last_checked, latest.status as last_status, changed.checked_at as last_changed
  from permitted p
  left join lateral (
   select m.checked_at,m.status from public.monitor_checks m
   where m.source_key=p.source_key order by m.checked_at desc,m.id desc limit 1
  ) latest on true
  left join lateral (
   select m.checked_at from public.monitor_checks m
   where m.source_key=p.source_key and m.status='changed'
   order by m.checked_at desc,m.id desc limit 1
  ) changed on true
 )
 select old.source_key,old.last_checked,old.last_status,old.last_changed from public.public_source_status() old
 union all
 select bnu.source_key,bnu.last_checked,bnu.last_status,bnu.last_changed from bnu;
$$;
revoke all on function public.public_source_status_v2() from public,anon,authenticated;
grant execute on function public.public_source_status_v2() to anon,authenticated;
