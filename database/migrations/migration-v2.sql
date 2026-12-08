-- V2 additions; run the entire file only for a NEW project.
create table public.children (id uuid primary key default gen_random_uuid(), title text not null, nickname text not null default '', birth date not null, instagram text not null default '', notes text not null default '');
create table public.milestone_templates (id uuid primary key default gen_random_uuid(), data jsonb not null);
create table public.family_records (id uuid primary key default gen_random_uuid(), child_id uuid not null references public.children(id) on delete restrict, kind text not null check(kind in ('observation','class','attendance','clinic','vaccination','insurance','favourite','growth','allergy','medical','document','memory','contact','routine','size','payment')), data jsonb not null, created_at timestamptz default now(), updated_at timestamptz default now(), updated_by uuid default auth.uid());
alter table public.lessons add column child_id uuid references public.children(id) on delete restrict;
create index family_records_child_kind on public.family_records(child_id,kind);
create index lessons_child on public.lessons(child_id);
create function public.family_member() returns boolean language sql stable security definer set search_path='' as $$ select exists(select 1 from public.parents where id=auth.uid()) $$;
revoke all on function public.family_member() from public;
grant execute on function public.family_member() to authenticated;
alter table public.children enable row level security;
alter table public.milestone_templates enable row level security;
alter table public.family_records enable row level security;
create policy children_family on public.children for all to authenticated using (public.family_member()) with check (public.family_member());
create policy templates_family on public.milestone_templates for all to authenticated using (public.family_member()) with check (public.family_member());
create policy records_family on public.family_records for all to authenticated using (public.family_member()) with check (public.family_member());
create function public.record_stamp() returns trigger language plpgsql set search_path='' as $$ begin new.updated_at=now();new.updated_by=auth.uid();return new;end $$;
create trigger family_record_stamp before update on public.family_records for each row execute function public.record_stamp();
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('family-private','family-private',false,15728640,array['application/pdf','image/jpeg','image/png','image/webp']);
create policy family_files_read on storage.objects for select to authenticated using (bucket_id='family-private' and public.family_member());
create policy family_files_insert on storage.objects for insert to authenticated with check (bucket_id='family-private' and public.family_member());
create policy family_files_delete on storage.objects for delete to authenticated using (bucket_id='family-private' and public.family_member());
-- For existing v1 lessons: create your real child first; then explicitly assign the existing rows to that child using SQL. Do not guess the UUID.
