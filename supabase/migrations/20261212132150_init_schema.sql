-- LotGate initial schema.
--
-- Access model: signed-in staff can read everything through the Data API and
-- write nothing. Every write goes through the application server (service
-- role), which applies the workflow rules in src/domain. The triggers below
-- are a second line of defence for the rules that must never be broken, even
-- by a server bug: release authority, immutability and append-only history.

create schema if not exists private;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'operator' check (role in ('operator', 'approver')),
  display_name text not null default ''
);

create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  -- Entered by the operator. Text, so leading zeros are preserved.
  target_product_code text not null check (btrim(target_product_code) <> ''),
  target_batch text not null check (btrim(target_batch) <> ''),
  state text not null default 'AWAITING_CERTIFICATE' check (
    state in (
      'AWAITING_CERTIFICATE', 'ELIGIBLE', 'BLOCKED',
      'CORRECTION_REQUESTED', 'MANUAL_REVIEW', 'RELEASED'
    )
  ),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  released_by uuid references public.profiles (id),
  released_at timestamptz,
  release_reason text,
  constraint released_has_approver check (
    (state = 'RELEASED') = (released_by is not null and released_at is not null)
  )
);

create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id),
  storage_path text not null unique,
  original_filename text not null,
  sha256 text not null,
  uploaded_by uuid not null references public.profiles (id),
  uploaded_at timestamptz not null default now()
);

create table public.verification_runs (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id),
  certificate_id uuid not null references public.certificates (id),
  -- The two raw model reads and the reconciled fields, as extracted.
  reads jsonb not null,
  fields jsonb not null,
  product_code_comparison text not null check (
    product_code_comparison in ('equal', 'differs', 'unverified')
  ),
  batch_comparison text not null check (
    batch_comparison in ('equal', 'differs', 'unverified')
  ),
  verdict text not null check (verdict in ('MATCH', 'MISMATCH', 'MANUAL_REVIEW')),
  created_by uuid not null references public.profiles (id),
  created_at timestamptz not null default now()
);

create table public.correction_requests (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid not null references public.shipments (id),
  verification_run_id uuid not null references public.verification_runs (id),
  body text not null,
  -- Supplier delivery is simulated in this build; no other value is allowed.
  delivery text not null default 'SIMULATED' check (delivery = 'SIMULATED'),
  status text not null default 'DRAFT' check (status in ('DRAFT', 'CONFIRMED')),
  confirmed_by uuid references public.profiles (id),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint confirmed_has_actor check (
    (status = 'CONFIRMED') = (confirmed_by is not null and confirmed_at is not null)
  )
);

create table public.audit_events (
  id bigint generated always as identity primary key,
  shipment_id uuid not null references public.shipments (id),
  actor_id uuid not null references public.profiles (id),
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index certificates_shipment_id_idx on public.certificates (shipment_id);
create index verification_runs_shipment_id_idx on public.verification_runs (shipment_id);
create index verification_runs_certificate_id_idx on public.verification_runs (certificate_id);
create index correction_requests_shipment_id_idx on public.correction_requests (shipment_id);
create index correction_requests_run_id_idx on public.correction_requests (verification_run_id);
create index audit_events_shipment_id_idx on public.audit_events (shipment_id);

-- ---------------------------------------------------------------------------
-- A profile for every new user. New users are always operators; promoting
-- someone to approver is a deliberate change made with the service role.
-- ---------------------------------------------------------------------------

create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(split_part(new.email, '@', 1), ''));
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------------------------------------------------------------------------
-- Guards
-- ---------------------------------------------------------------------------

create function private.guard_shipment_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.state = 'RELEASED' then
    raise exception 'A released shipment cannot be changed.';
  end if;

  if new.target_product_code is distinct from old.target_product_code
    or new.target_batch is distinct from old.target_batch
    or new.created_by is distinct from old.created_by
    or new.created_at is distinct from old.created_at then
    raise exception 'A shipment''s target and origin cannot be changed.';
  end if;

  if new.state = 'RELEASED' then
    if old.state not in ('ELIGIBLE', 'MANUAL_REVIEW') then
      raise exception 'A shipment in state % cannot be released.', old.state;
    end if;
    if not exists (
      select 1 from public.profiles p
      where p.id = new.released_by and p.role = 'approver'
    ) then
      raise exception 'Only an approver may release a shipment.';
    end if;
    if old.state = 'MANUAL_REVIEW'
      and btrim(coalesce(new.release_reason, '')) = '' then
      raise exception 'Releasing from manual review needs a written reason.';
    end if;
  end if;

  return new;
end;
$$;

create trigger shipments_guard_update
  before update on public.shipments
  for each row execute function private.guard_shipment_update();

create function private.reject_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception '% is append-only: % is not allowed.', tg_table_name, tg_op;
end;
$$;

create trigger audit_events_append_only
  before update or delete on public.audit_events
  for each row execute function private.reject_change();
create trigger audit_events_no_truncate
  before truncate on public.audit_events
  for each statement execute function private.reject_change();

create trigger verification_runs_append_only
  before update or delete on public.verification_runs
  for each row execute function private.reject_change();

create trigger certificates_append_only
  before update or delete on public.certificates
  for each row execute function private.reject_change();

create trigger shipments_no_delete
  before delete on public.shipments
  for each row execute function private.reject_change();

-- ---------------------------------------------------------------------------
-- Row-level security and grants: staff read, nobody but the server writes.
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.shipments enable row level security;
alter table public.certificates enable row level security;
alter table public.verification_runs enable row level security;
alter table public.correction_requests enable row level security;
alter table public.audit_events enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant select, insert, update on all tables in schema public to service_role;

-- Single-tenant workspace: every signed-in member of staff sees every record.
create policy "Staff can read profiles" on public.profiles
  for select to authenticated using (true);
create policy "Staff can read shipments" on public.shipments
  for select to authenticated using (true);
create policy "Staff can read certificates" on public.certificates
  for select to authenticated using (true);
create policy "Staff can read verification runs" on public.verification_runs
  for select to authenticated using (true);
create policy "Staff can read correction requests" on public.correction_requests
  for select to authenticated using (true);
create policy "Staff can read audit events" on public.audit_events
  for select to authenticated using (true);

-- ---------------------------------------------------------------------------
-- Storage: a private bucket for certificate PDFs. No storage policies are
-- defined, so only the server (service role) can read or write objects.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('certificates', 'certificates', false, 10485760, array['application/pdf'])
on conflict (id) do nothing;
