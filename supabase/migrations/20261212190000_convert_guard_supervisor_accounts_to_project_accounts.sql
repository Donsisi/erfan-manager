-- Convert guard supervisor accounts from guard-based to project-based.
-- Existing supervisor assignment history remains unchanged.

drop index if exists public.guard_supervisor_accounts_guard_id_idx;

alter table public.guard_supervisor_accounts
  drop column guard_id;

alter table public.guard_supervisor_accounts
  add column project_id uuid not null
  references public.projects(id) on delete restrict;

create unique index guard_supervisor_accounts_project_id_uidx
  on public.guard_supervisor_accounts(project_id);

-- A supervisor account can access only its own active project.
create or replace function private.is_guard_supervisor_project(
  p_project_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.profiles p
    join public.guard_supervisor_accounts a
      on a.profile_id = p.id
    join public.projects pr
      on pr.id = a.project_id
    where p.id = (select auth.uid())
      and p.role = 'guard_supervisor'
      and p.is_active = true
      and a.project_id = p_project_id
      and pr.is_active = true
  );
$function$;

-- Guards assigned to the account's project during the current
-- supervisor assignment period are visible.
create or replace function private.is_guard_supervisor_guard(
  p_guard_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.profiles p
    join public.guard_supervisor_accounts a
      on a.profile_id = p.id
    join public.projects pr
      on pr.id = a.project_id
    join public.project_guard_supervisors s
      on s.project_id = a.project_id
     and s.end_at is null
    join public.guard_assignments ga
      on ga.project_id = a.project_id
     and ga.guard_id = p_guard_id
     and tstzrange(ga.start_at, ga.end_at, '[)')
         && tstzrange(s.start_at, s.end_at, '[)')
    where p.id = (select auth.uid())
      and p.role = 'guard_supervisor'
      and p.is_active = true
      and pr.is_active = true
  );
$function$;

-- Assignment visibility is limited to the account's project
-- and the active supervisor assignment period.
create or replace function private.is_guard_supervisor_assignment(
  p_assignment_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.profiles p
    join public.guard_supervisor_accounts a
      on a.profile_id = p.id
    join public.projects pr
      on pr.id = a.project_id
    join public.project_guard_supervisors s
      on s.project_id = a.project_id
     and s.end_at is null
    join public.guard_assignments ga
      on ga.project_id = a.project_id
     and ga.id = p_assignment_id
     and tstzrange(ga.start_at, ga.end_at, '[)')
         && tstzrange(s.start_at, s.end_at, '[)')
    where p.id = (select auth.uid())
      and p.role = 'guard_supervisor'
      and p.is_active = true
      and pr.is_active = true
  );
$function$;

revoke all on function private.is_guard_supervisor_project(uuid)
  from public, anon;
revoke all on function private.is_guard_supervisor_guard(uuid)
  from public, anon;
revoke all on function private.is_guard_supervisor_assignment(uuid)
  from public, anon;

grant execute on function private.is_guard_supervisor_project(uuid)
  to authenticated;
grant execute on function private.is_guard_supervisor_guard(uuid)
  to authenticated;
grant execute on function private.is_guard_supervisor_assignment(uuid)
  to authenticated;
