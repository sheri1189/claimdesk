-- =====================================================================
-- ClaimDesk — Milestone 2 + 3 (run AFTER schema.sql and 002_evidence.sql)
-- Safe to re-run.
--   M2: follow-up date + evidence checklist on cases, activity timeline
--   M3: claim letters, recovery ledger (payments), team members & invites
-- =====================================================================

-- ---------------------------------------------------------------------
-- New columns on cases
-- ---------------------------------------------------------------------
alter table public.cases add column if not exists next_follow_up date;
alter table public.cases add column if not exists checklist jsonb not null default '{}'::jsonb;

-- ---------------------------------------------------------------------
-- Activity timeline
-- ---------------------------------------------------------------------
create table if not exists public.case_activity (
  id              uuid primary key default gen_random_uuid(),
  case_id         uuid not null references public.cases(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kind            text not null check (kind in ('created','status','note','evidence','letter','payment','follow_up','edit')),
  message         text not null,
  meta            jsonb not null default '{}'::jsonb,
  created_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now()
);
create index if not exists case_activity_case_idx on public.case_activity(case_id, created_at desc);

alter table public.case_activity enable row level security;

drop policy if exists "activity_select" on public.case_activity;
create policy "activity_select" on public.case_activity
  for select to authenticated using (public.is_org_member(organization_id));

-- Users may only insert notes directly; everything else comes from triggers.
drop policy if exists "activity_insert_note" on public.case_activity;
create policy "activity_insert_note" on public.case_activity
  for insert to authenticated
  with check (
    kind = 'note'
    and public.is_org_member(organization_id)
    and created_by = auth.uid()
    and exists (select 1 from public.cases c where c.id = case_id and c.organization_id = case_activity.organization_id)
  );

drop policy if exists "activity_delete_own_note" on public.case_activity;
create policy "activity_delete_own_note" on public.case_activity
  for delete to authenticated using (kind = 'note' and created_by = auth.uid());

-- Helper used by triggers
create or replace function public.log_activity(p_case uuid, p_org uuid, p_kind text, p_message text, p_meta jsonb default '{}'::jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.case_activity (case_id, organization_id, kind, message, meta, created_by)
  values (p_case, p_org, p_kind, p_message, coalesce(p_meta, '{}'::jsonb), auth.uid());
$$;

-- Case created / status / follow-up / edits
create or replace function public.cases_activity_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(new.id, new.organization_id, 'created', 'Case created', jsonb_build_object('reference', new.reference));
    return new;
  end if;

  if new.status is distinct from old.status then
    perform public.log_activity(new.id, new.organization_id, 'status',
      'Status changed to ' || replace(new.status, '_', ' '),
      jsonb_build_object('from', old.status, 'to', new.status));
  end if;

  if new.next_follow_up is distinct from old.next_follow_up then
    perform public.log_activity(new.id, new.organization_id, 'follow_up',
      case when new.next_follow_up is null then 'Follow-up cleared'
           else 'Follow-up set for ' || to_char(new.next_follow_up, 'DD Mon YYYY') end,
      jsonb_build_object('date', new.next_follow_up));
  end if;

  if (new.title, new.convention, new.claim_type, new.delivery_date, new.expected_delivery_date, new.takeover_date,
      new.aware_date, new.event_date, new.apparent, new.weight_kg, new.packages, new.cargo_value, new.claimed_amount,
      new.customer_name, new.carrier_name, new.transport_doc)
     is distinct from
     (old.title, old.convention, old.claim_type, old.delivery_date, old.expected_delivery_date, old.takeover_date,
      old.aware_date, old.event_date, old.apparent, old.weight_kg, old.packages, old.cargo_value, old.claimed_amount,
      old.customer_name, old.carrier_name, old.transport_doc) then
    perform public.log_activity(new.id, new.organization_id, 'edit', 'Case details updated');
  end if;

  return new;
end $$;

drop trigger if exists cases_activity on public.cases;
create trigger cases_activity after insert or update on public.cases
  for each row execute function public.cases_activity_trigger();

-- Evidence added
create or replace function public.evidence_activity_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.log_activity(new.case_id, new.organization_id, 'evidence', 'Photo evidence added');
  return new;
end $$;

drop trigger if exists evidence_activity on public.case_evidence;
create trigger evidence_activity after insert on public.case_evidence
  for each row execute function public.evidence_activity_trigger();

-- ---------------------------------------------------------------------
-- Claim letters
-- ---------------------------------------------------------------------
create table if not exists public.case_letters (
  id              uuid primary key default gen_random_uuid(),
  case_id         uuid not null references public.cases(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  kind            text not null check (kind in ('notice','claim','follow_up','extension')),
  recipient       text,
  subject         text not null,
  body            text not null,
  created_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now()
);
create index if not exists case_letters_case_idx on public.case_letters(case_id, created_at desc);

alter table public.case_letters enable row level security;

drop policy if exists "letters_select" on public.case_letters;
create policy "letters_select" on public.case_letters
  for select to authenticated using (public.is_org_member(organization_id));

drop policy if exists "letters_insert" on public.case_letters;
create policy "letters_insert" on public.case_letters
  for insert to authenticated
  with check (
    public.is_org_member(organization_id) and created_by = auth.uid()
    and exists (select 1 from public.cases c where c.id = case_id and c.organization_id = case_letters.organization_id)
  );

drop policy if exists "letters_delete" on public.case_letters;
create policy "letters_delete" on public.case_letters
  for delete to authenticated using (created_by = auth.uid() or public.is_org_admin(organization_id));

create or replace function public.letters_activity_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public.log_activity(new.case_id, new.organization_id, 'letter',
    'Letter saved: ' || new.subject, jsonb_build_object('letter_id', new.id, 'kind', new.kind));
  return new;
end $$;

drop trigger if exists letters_activity on public.case_letters;
create trigger letters_activity after insert on public.case_letters
  for each row execute function public.letters_activity_trigger();

-- ---------------------------------------------------------------------
-- Recovery ledger (payments received)
-- ---------------------------------------------------------------------
create table if not exists public.case_payments (
  id              uuid primary key default gen_random_uuid(),
  case_id         uuid not null references public.cases(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  amount          numeric(14,2) not null check (amount > 0),
  currency        text not null default 'GBP',
  received_on     date not null default current_date,
  payer           text,
  reference       text,
  created_by      uuid references auth.users(id) on delete set null,
  created_at      timestamptz not null default now()
);
create index if not exists case_payments_case_idx on public.case_payments(case_id, received_on desc);
create index if not exists case_payments_org_idx on public.case_payments(organization_id, received_on desc);

alter table public.case_payments enable row level security;

drop policy if exists "payments_select" on public.case_payments;
create policy "payments_select" on public.case_payments
  for select to authenticated using (public.is_org_member(organization_id));

drop policy if exists "payments_insert" on public.case_payments;
create policy "payments_insert" on public.case_payments
  for insert to authenticated
  with check (
    public.is_org_member(organization_id) and created_by = auth.uid()
    and exists (select 1 from public.cases c where c.id = case_id and c.organization_id = case_payments.organization_id)
  );

drop policy if exists "payments_delete" on public.case_payments;
create policy "payments_delete" on public.case_payments
  for delete to authenticated using (created_by = auth.uid() or public.is_org_admin(organization_id));

-- Keep cases.recovered_amount = sum of payments, and log activity
create or replace function public.payments_sync_trigger()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_case uuid := coalesce(new.case_id, old.case_id);
  v_org  uuid := coalesce(new.organization_id, old.organization_id);
begin
  update public.cases
     set recovered_amount = (select sum(amount) from public.case_payments where case_id = v_case)
   where id = v_case;

  if tg_op = 'INSERT' then
    perform public.log_activity(v_case, v_org, 'payment',
      'Payment received: ' || new.currency || ' ' || to_char(new.amount, 'FM999,999,990.00')
        || coalesce(' from ' || new.payer, ''),
      jsonb_build_object('payment_id', new.id, 'amount', new.amount));
  elsif tg_op = 'DELETE' then
    perform public.log_activity(v_case, v_org, 'payment',
      'Payment removed: ' || old.currency || ' ' || to_char(old.amount, 'FM999,999,990.00'));
  end if;
  return null;
end $$;

drop trigger if exists payments_sync on public.case_payments;
create trigger payments_sync after insert or delete on public.case_payments
  for each row execute function public.payments_sync_trigger();

-- ---------------------------------------------------------------------
-- Team: members list + invites
-- ---------------------------------------------------------------------
create table if not exists public.organization_invites (
  id              uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email           text not null,
  role            text not null default 'member' check (role in ('admin','member')),
  invited_by      uuid references auth.users(id) on delete set null,
  accepted_at     timestamptz,
  created_at      timestamptz not null default now()
);
create unique index if not exists org_invites_unique_pending
  on public.organization_invites(organization_id, lower(email)) where accepted_at is null;

alter table public.organization_invites enable row level security;

drop policy if exists "invites_select_admin" on public.organization_invites;
create policy "invites_select_admin" on public.organization_invites
  for select to authenticated using (public.is_org_member(organization_id));

drop policy if exists "invites_insert_admin" on public.organization_invites;
create policy "invites_insert_admin" on public.organization_invites
  for insert to authenticated
  with check (public.is_org_admin(organization_id) and invited_by = auth.uid());

drop policy if exists "invites_delete_admin" on public.organization_invites;
create policy "invites_delete_admin" on public.organization_invites
  for delete to authenticated using (public.is_org_admin(organization_id));

-- Members of my organization (profiles RLS only shows yourself, so use a definer function)
create or replace function public.org_members(p_org uuid)
returns table (user_id uuid, full_name text, email text, role text, joined_at timestamptz)
language sql stable security definer set search_path = public as $$
  select m.user_id, p.full_name, coalesce(p.email, u.email::text), m.role, m.created_at
  from public.organization_members m
  left join public.profiles p on p.id = m.user_id
  left join auth.users u on u.id = m.user_id
  where m.organization_id = p_org and public.is_org_member(p_org)
  order by m.created_at;
$$;
grant execute on function public.org_members(uuid) to authenticated;

-- Pending invites for the signed-in user's email (used on onboarding)
create or replace function public.my_pending_invites()
returns table (invite_id uuid, organization_id uuid, organization_name text, role text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select i.id, i.organization_id, o.name, i.role, i.created_at
  from public.organization_invites i
  join public.organizations o on o.id = i.organization_id
  where i.accepted_at is null
    and lower(i.email) = lower((select email from auth.users where id = auth.uid()))
  order by i.created_at desc;
$$;
grant execute on function public.my_pending_invites() to authenticated;

create or replace function public.accept_invite(p_invite uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_inv public.organization_invites%rowtype;
  v_email text;
begin
  if auth.uid() is null then raise exception 'Not authenticated'; end if;
  select email into v_email from auth.users where id = auth.uid();

  select * into v_inv from public.organization_invites
   where id = p_invite and accepted_at is null and lower(email) = lower(v_email);
  if not found then raise exception 'Invite not found or already used'; end if;

  insert into public.organization_members (organization_id, user_id, role)
  values (v_inv.organization_id, auth.uid(), v_inv.role)
  on conflict (organization_id, user_id) do nothing;

  insert into public.profiles (id, email, organization_id)
  values (auth.uid(), v_email, v_inv.organization_id)
  on conflict (id) do update set organization_id = excluded.organization_id;

  update public.organization_invites set accepted_at = now() where id = p_invite;
  return v_inv.organization_id;
end $$;
grant execute on function public.accept_invite(uuid) to authenticated;

-- Admins can remove a member (not themselves, not the owner)
create or replace function public.remove_member(p_org uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_org_admin(p_org) then raise exception 'Only admins can remove members'; end if;
  if p_user = auth.uid() then raise exception 'You cannot remove yourself'; end if;
  if exists (select 1 from public.organization_members where organization_id = p_org and user_id = p_user and role = 'owner') then
    raise exception 'The owner cannot be removed';
  end if;
  delete from public.organization_members where organization_id = p_org and user_id = p_user;
  update public.profiles set organization_id = null where id = p_user and organization_id = p_org;
end $$;
grant execute on function public.remove_member(uuid, uuid) to authenticated;

-- Role of the current user in an org (for showing admin-only UI)
create or replace function public.my_role(p_org uuid)
returns text language sql stable security definer set search_path = public as $$
  select role from public.organization_members where organization_id = p_org and user_id = auth.uid();
$$;
grant execute on function public.my_role(uuid) to authenticated;

-- ---------------------------------------------------------------------
-- Backfill: a "created" activity for cases that existed before this migration
-- ---------------------------------------------------------------------
insert into public.case_activity (case_id, organization_id, kind, message, created_by, created_at)
select c.id, c.organization_id, 'created', 'Case created', c.created_by, c.created_at
from public.cases c
where not exists (select 1 from public.case_activity a where a.case_id = c.id and a.kind = 'created');
