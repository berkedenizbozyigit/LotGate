-- Accounts are provisioned by an administrator (see scripts/seed-demo-users.mjs).
-- A sign-up through the public auth API must never become staff, so profiles
-- are no longer created automatically and reading requires a staff profile.

drop trigger on_auth_user_created on auth.users;
drop function private.handle_new_user();

create function private.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role in ('operator', 'approver')
  );
$$;

revoke all on function private.is_staff() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_staff() to authenticated;

alter policy "Staff can read profiles" on public.profiles
  using ((select private.is_staff()));
alter policy "Staff can read shipments" on public.shipments
  using ((select private.is_staff()));
alter policy "Staff can read certificates" on public.certificates
  using ((select private.is_staff()));
alter policy "Staff can read verification runs" on public.verification_runs
  using ((select private.is_staff()));
alter policy "Staff can read correction requests" on public.correction_requests
  using ((select private.is_staff()));
alter policy "Staff can read audit events" on public.audit_events
  using ((select private.is_staff()));
