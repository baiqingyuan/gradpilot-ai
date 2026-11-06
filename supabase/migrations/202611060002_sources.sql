-- These fields describe a specific application cycle and its official evidence.
alter table public.programs add column deadline text, add column deadline_url text, add column cost_url text, add column verified_at timestamptz, add column intake text;
