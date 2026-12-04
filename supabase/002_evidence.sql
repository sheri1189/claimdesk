-- =====================================================================
-- ClaimDesk — Evidence photos (run AFTER schema.sql). Safe to re-run.
-- Creates: case_evidence table + RLS, private storage bucket + policies.
-- Storage path format: <organization_id>/<case_id>/<file>.jpg
-- =====================================================================

create table if not exists public.case_evidence (
  id              uuid primary key default gen_random_uuid(),
  case_id         uuid not null references public.cases(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  storage_path    text not null unique,
  caption         text,
  created_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now()
);

create index if not exists case_evidence_case_idx on public.case_evidence(case_id, created_at desc);

alter table public.case_evidence enable row level security;

drop policy if exists "evidence_select" on public.case_evidence;
create policy "evidence_select" on public.case_evidence
  for select to authenticated using (public.is_org_member(organization_id));

drop policy if exists "evidence_insert" on public.case_evidence;
create policy "evidence_insert" on public.case_evidence
  for insert to authenticated
  with check (
    public.is_org_member(organization_id)
    and created_by = auth.uid()
    and exists (select 1 from public.cases c where c.id = case_id and c.organization_id = case_evidence.organization_id)
  );

drop policy if exists "evidence_delete" on public.case_evidence;
create policy "evidence_delete" on public.case_evidence
  for delete to authenticated
  using (public.is_org_member(organization_id) and (created_by = auth.uid() or public.is_org_admin(organization_id)));

-- ---------------------------------------------------------------------
-- Storage bucket (private, images only, max 10 MB)
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('case-evidence', 'case-evidence', false, 10485760, array['image/jpeg','image/png','image/heic','image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Helper: first folder of the object path must be an org the user belongs to
create or replace function public.storage_org_member(object_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select case
    when (storage.foldername(object_name))[1] ~ '^[0-9a-fA-F-]{36}$'
      then public.is_org_member(((storage.foldername(object_name))[1])::uuid)
    else false
  end;
$$;
grant execute on function public.storage_org_member(text) to authenticated;

drop policy if exists "evidence_storage_select" on storage.objects;
create policy "evidence_storage_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'case-evidence' and public.storage_org_member(name));

drop policy if exists "evidence_storage_insert" on storage.objects;
create policy "evidence_storage_insert" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'case-evidence' and public.storage_org_member(name));

drop policy if exists "evidence_storage_delete" on storage.objects;
create policy "evidence_storage_delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'case-evidence' and public.storage_org_member(name));
