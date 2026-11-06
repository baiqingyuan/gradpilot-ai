-- Each source owns one atomically replaced public snapshot.
create table public.official_supervisor_snapshots (
 source_key text primary key,
 source_url text not null,
 entries jsonb not null check (jsonb_typeof(entries) = 'array'),
 retrieved_at timestamptz not null default now()
);
alter table public.official_supervisor_snapshots enable row level security;
create policy official_supervisors_public_read on public.official_supervisor_snapshots for select to anon, authenticated using (true);
revoke all on public.official_supervisor_snapshots from anon, authenticated;
grant select on public.official_supervisor_snapshots to anon, authenticated;
grant select, insert, update on public.official_supervisor_snapshots to service_role;

create function public.replace_pku_supervisor_snapshot(entries jsonb) returns integer
language plpgsql security invoker set search_path = public as $$
begin
 if jsonb_typeof(entries) <> 'array' or jsonb_array_length(entries) < 20 or jsonb_array_length(entries) > 1000 then
  raise exception 'invalid snapshot size';
 end if;
 insert into public.official_supervisor_snapshots(source_key,source_url,entries,retrieved_at)
 values ('pku-cs-supervisors','https://cs.pku.edu.cn/zsxx/yjszs/dsxx.htm',entries,now())
 on conflict (source_key) do update set entries=excluded.entries,retrieved_at=excluded.retrieved_at;
 return jsonb_array_length(entries);
end;
$$;
revoke all on function public.replace_pku_supervisor_snapshot(jsonb) from public, anon, authenticated;
grant execute on function public.replace_pku_supervisor_snapshot(jsonb) to service_role;
