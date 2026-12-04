-- =====================================================================
-- ClaimDesk — Milestone 1 database schema (Supabase / Postgres)
-- Run this whole file once in: Supabase Dashboard -> SQL Editor -> New query -> Run
-- Safe to re-run: uses IF NOT EXISTS / CREATE OR REPLACE / DROP POLICY IF EXISTS.
-- The same database will be used later by the Next.js web app.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------
create table if not exists public.organizations (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (char_length(name) between 2 and 120),
  country       text not null default 'GB',
  base_currency text not null default 'GBP' check (char_length(base_currency) = 3),
  sdr_rate      numeric(12,6) check (sdr_rate is null or sdr_rate > 0),
  created_by    uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  email           text,
  full_name       text,
  organization_id uuid references public.organizations(id) on delete set null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  role            text not null default 'member' check (role in ('owner','admin','member')),
  created_at      timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create table if not exists public.cases (
  id               uuid primary key default gen_random_uuid(),
  organization_id  uuid not null references public.organizations(id) on delete cascade,
  reference        text not null,
  title            text not null,
  convention       text not null check (convention in ('montreal','cmr','hague_visby','bifa')),
  claim_type       text not null check (claim_type in ('damage','loss','delay')),
  status           text not null default 'open'
                   check (status in ('open','notified','claim_submitted','negotiating','recovered','rejected','closed')),
  customer_name    text,
  carrier_name     text,
  transport_doc    text,           -- AWB / CMR note / B/L number
  delivery_date    date,
  expected_delivery_date date,
  takeover_date    date,
  aware_date       date,
  event_date       date,
  apparent         boolean,
  wilful_misconduct boolean not null default false,
  weight_kg        numeric(12,3),
  packages         integer,
  cargo_value      numeric(14,2),
  claimed_amount   numeric(14,2),
  recovered_amount numeric(14,2),
  currency         text not null default 'GBP',
  notice_deadline  date,
  time_bar_date    date,
  limit_sdr        numeric(14,2),
  limit_amount     numeric(14,2),
  notes            text,
  created_by       uuid references auth.users(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists cases_org_idx       on public.cases(organization_id);
create index if not exists cases_time_bar_idx  on public.cases(organization_id, time_bar_date);
create index if not exists cases_notice_idx    on public.cases(organization_id, notice_deadline);

create table if not exists public.calculations (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  case_id         uuid references public.cases(id) on delete set null,
  convention      text not null,
  claim_type      text not null,
  input           jsonb not null,
  result          jsonb not null,
  rules_version   text not null,
  created_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now()
);

create index if not exists calculations_org_idx on public.calculations(organization_id, created_at desc);

-- ---------------------------------------------------------------------
-- updated_at trigger
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists organizations_updated_at on public.organizations;
create trigger organizations_updated_at before update on public.organizations
  for each row execute function public.set_updated_at();

drop trigger if exists profiles_updated_at on public.profiles;
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists cases_updated_at on public.cases;
create trigger cases_updated_at before update on public.cases
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- New user -> profile row
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Helper: is the current user a member of this org? (security definer
-- avoids RLS recursion on organization_members)
-- ---------------------------------------------------------------------
create or replace function public.is_org_member(org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organization_members
    where organization_id = org and user_id = auth.uid()
  );
$$;

create or replace function public.is_org_admin(org uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.organization_members
    where organization_id = org and user_id = auth.uid() and role in ('owner','admin')
  );
$$;

-- ---------------------------------------------------------------------
-- RPC: create organization during onboarding (atomic)
-- ---------------------------------------------------------------------
create or replace function public.create_organization(
  p_name text,
  p_country text default 'GB',
  p_currency text default 'GBP'
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_org uuid;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  insert into public.organizations (name, country, base_currency, created_by)
  values (trim(p_name), upper(coalesce(p_country,'GB')), upper(coalesce(p_currency,'GBP')), auth.uid())
  returning id into v_org;

  insert into public.organization_members (organization_id, user_id, role)
  values (v_org, auth.uid(), 'owner');

  insert into public.profiles (id, organization_id)
  values (auth.uid(), v_org)
  on conflict (id) do update set organization_id = excluded.organization_id;

  return v_org;
end $$;

grant execute on function public.create_organization(text, text, text) to authenticated;
grant execute on function public.is_org_member(uuid) to authenticated;
grant execute on function public.is_org_admin(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.organizations        enable row level security;
alter table public.profiles             enable row level security;
alter table public.organization_members enable row level security;
alter table public.cases                enable row level security;
alter table public.calculations         enable row level security;

-- profiles: you can see and edit only yourself (org changes go through the RPC)
drop policy if exists "profiles_select_self" on public.profiles;
create policy "profiles_select_self" on public.profiles
  for select to authenticated using (id = auth.uid());

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update to authenticated using (id = auth.uid())
  with check (id = auth.uid() and organization_id is not distinct from (select p.organization_id from public.profiles p where p.id = auth.uid()));

-- organizations
drop policy if exists "orgs_select_member" on public.organizations;
create policy "orgs_select_member" on public.organizations
  for select to authenticated using (public.is_org_member(id));

drop policy if exists "orgs_update_admin" on public.organizations;
create policy "orgs_update_admin" on public.organizations
  for update to authenticated using (public.is_org_admin(id)) with check (public.is_org_admin(id));

-- organization_members (read-only from the app in M1)
drop policy if exists "members_select_same_org" on public.organization_members;
create policy "members_select_same_org" on public.organization_members
  for select to authenticated using (public.is_org_member(organization_id));

-- cases
drop policy if exists "cases_select" on public.cases;
create policy "cases_select" on public.cases
  for select to authenticated using (public.is_org_member(organization_id));

drop policy if exists "cases_insert" on public.cases;
create policy "cases_insert" on public.cases
  for insert to authenticated with check (public.is_org_member(organization_id) and created_by = auth.uid());

drop policy if exists "cases_update" on public.cases;
create policy "cases_update" on public.cases
  for update to authenticated using (public.is_org_member(organization_id))
  with check (public.is_org_member(organization_id));

drop policy if exists "cases_delete" on public.cases;
create policy "cases_delete" on public.cases
  for delete to authenticated using (public.is_org_admin(organization_id));

-- calculations
drop policy if exists "calcs_select" on public.calculations;
create policy "calcs_select" on public.calculations
  for select to authenticated using (public.is_org_member(organization_id));

drop policy if exists "calcs_insert" on public.calculations;
create policy "calcs_insert" on public.calculations
  for insert to authenticated with check (public.is_org_member(organization_id) and created_by = auth.uid());

drop policy if exists "calcs_delete" on public.calculations;
create policy "calcs_delete" on public.calculations
  for delete to authenticated using (created_by = auth.uid());

-- ---------------------------------------------------------------------
-- Backfill: users who signed up BEFORE this script ran get a profile row
-- ---------------------------------------------------------------------
insert into public.profiles (id, email, full_name)
select u.id, u.email, coalesce(u.raw_user_meta_data->>'full_name', '')
from auth.users u
on conflict (id) do nothing;
