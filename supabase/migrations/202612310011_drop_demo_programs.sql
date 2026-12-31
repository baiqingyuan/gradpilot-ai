-- Remove leftover fictional programme rows from earlier demo seeds.
delete from public.programs
where is_demo = true;

delete from public.notices
where is_demo = true;
