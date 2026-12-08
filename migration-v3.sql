-- Run after v2, in the existing Supabase project. No existing rows are removed.
alter table public.children add column if not exists gender text not null default 'Not specified';
alter table public.children add column if not exists theme text not null default 'Automatic';
