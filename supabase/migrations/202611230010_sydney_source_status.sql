-- Extend the public status allowlist without exposing monitor records or hashes.
-- Requires 202611100009_recommend_source_status.sql.
create or replace function public.public_source_status_v4()
returns table (source_key text, last_checked timestamptz, last_status text, last_changed timestamptz)
language sql stable security definer set search_path = ''
as $$
 select prior.source_key, prior.last_checked, prior.last_status, prior.last_changed
 from public.public_source_status_v3() as prior
 union all
 select p.source_key, latest.checked_at, latest.status, changed.checked_at
 from unnest(array[
  'sydney-application-dates','sydney-fee-guide','sydney-mcs-rules','sydney-cyber-rules',
  'sydney-mds-rules','sydney-health-data-rules','sydney-rtp'
 ]::text[]) as p(source_key)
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
revoke all on function public.public_source_status_v4() from public,anon,authenticated;
grant execute on function public.public_source_status_v4() to anon,authenticated;
