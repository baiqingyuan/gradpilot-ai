-- Run once only on a new empty Supabase project.
begin;

-- supabase/migrations/202611060001_initial.sql
create extension if not exists pgcrypto;
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade, display_name text, created_at timestamptz not null default now());
create table public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
create table public.programs (id uuid primary key default gen_random_uuid(), school text not null, name text not null, region text, direction text, degree text, requirements text, cost text, is_demo boolean not null default true, published boolean not null default false);
create table public.sources (id uuid primary key default gen_random_uuid(), name text not null, url text not null, active boolean not null default false);
create table public.notices (id uuid primary key default gen_random_uuid(), source_id uuid references public.sources(id), title text not null, body text, observed_at timestamptz, published boolean not null default false, is_demo boolean not null default true);
create table public.favorites (user_id uuid not null references auth.users(id) on delete cascade, program_id uuid not null references public.programs(id) on delete cascade, primary key(user_id,program_id));
create table public.tasks (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, title text not null, completed boolean not null default false);
create function public.is_admin() returns boolean language sql stable security definer set search_path = '' as $$ select exists(select 1 from public.admins where user_id = auth.uid()) $$;
revoke all on function public.is_admin() from public; grant execute on function public.is_admin() to authenticated;
alter table public.profiles enable row level security; alter table public.admins enable row level security; alter table public.programs enable row level security; alter table public.sources enable row level security; alter table public.notices enable row level security; alter table public.favorites enable row level security; alter table public.tasks enable row level security;
create policy profiles_own on public.profiles for all to authenticated using (id=auth.uid()) with check (id=auth.uid());
create policy programs_read on public.programs for select to anon, authenticated using (published);
create policy programs_admin on public.programs for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy sources_admin on public.sources for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy notices_read on public.notices for select to anon, authenticated using (published);
create policy notices_admin on public.notices for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy favorites_own on public.favorites for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());
create policy tasks_own on public.tasks for all to authenticated using (user_id=auth.uid()) with check (user_id=auth.uid());


-- supabase/migrations/202611060002_sources.sql
-- These fields describe a specific application cycle and its official evidence.
alter table public.programs add column deadline text, add column deadline_url text, add column cost_url text, add column verified_at timestamptz, add column intake text;


-- supabase/migrations/202611060003_api_grants.sql
-- Explicit Data API grants for projects with automatic table exposure disabled.
grant usage on schema public to anon, authenticated;
grant select on public.programs, public.notices to anon, authenticated;
grant insert, update, delete on public.programs, public.notices to authenticated;
grant select, insert, update, delete on public.sources to authenticated;
grant select, insert, update, delete on public.profiles, public.favorites, public.tasks to authenticated;
-- public.admins intentionally has no direct Data API grants; RLS enforces row policies on all tables.


-- supabase/seed.sql
-- 虚构示例，不是真实招生信息。
insert into public.programs (school,name,region,direction,degree,requirements,cost,is_demo,published) values
('示例大学 A','计算机科学 · 推免项目','国内','人工智能','硕士','以官方公布为准','待核实',true,true),
('示例大学 B','Computer Science MSc','海外','计算机系统','硕士','以官方公布为准','待核实',true,true),
('示例大学 C','数据科学 · 研究型硕士','海外','数据科学','硕士','以官方公布为准','待核实',true,true),
('示例大学 D','软件工程 · 推免项目','国内','软件工程','硕士','以官方公布为准','待核实',true,true);


-- supabase/official_seed.sql
-- Manually checked against official pages on 2026-11-06; not live and subject to change.
-- Run once after migrations; review the official pages before reusing.
insert into public.programs (school,name,region,direction,degree,requirements,cost,is_demo,published,intake,deadline,deadline_url,cost_url,verified_at) values
('Carnegie Mellon University','Master of Science in Computer Science','海外','计算机科学','硕士','GRE 强烈建议；语言和材料要求见官网。','申请费：早申每项目 80 美元；2026-11-18 后每项目 100 美元。学费另查官网。',false,true,'官网所列 2026 年申请周期','最终截止 2026-12-09 15:00 美国东部时间','https://csd.cs.cmu.edu/academics/masters/admissions','https://csd.cs.cmu.edu/academics/masters/admissions','2026-11-06T00:00:00+08:00'),
('National University of Singapore','Master of Computing (General Track)','海外','计算机科学','硕士','申请要求请查官网。','2027 年 8 月入学起：学费 S$76,409（含 9% GST，最多 52 units）；申请费 S$109，其他费用另计。',false,true,'2027 年 8 月入学','2027-01-31（官网未注明具体时间）','https://www.comp.nus.edu.sg/programmes/pg/mcomp-gen/application/','https://www.comp.nus.edu.sg/programmes/pg/mcomp-gen/fees/','2026-11-06T00:00:00+08:00');

commit;
