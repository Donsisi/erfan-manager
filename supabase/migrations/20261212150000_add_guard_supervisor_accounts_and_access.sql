-- Guard supervisor account linkage and read-only project access.
-- No account is created and no existing assignment is modified.

create table public.guard_supervisor_accounts (
  profile_id uuid primary key
    references public.profiles(id) on delete cascade,
  guard_id uuid not null unique
    references public.guards(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index guard_supervisor_accounts_guard_id_idx
  on public.guard_supervisor_accounts(guard_id);

alter table public.guard_supervisor_accounts enable row level security;

create policy "CEO can manage guard supervisor accounts"
  on public.guard_supervisor_accounts
  for all
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'ceo'
        and p.is_active = true
    )
  )
  with check (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'ceo'
        and p.is_active = true
    )
  );

create policy "Guard supervisors can view own account link"
  on public.guard_supervisor_accounts
  for select
  to authenticated
  using (profile_id = (select auth.uid()));

grant select, insert, update, delete
  on public.guard_supervisor_accounts to authenticated;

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
    join public.project_guard_supervisors s
      on s.guard_id = a.guard_id
    join public.projects pr
      on pr.id = s.project_id
    where p.id = (select auth.uid())
      and p.role = 'guard_supervisor'
      and p.is_active = true
      and s.project_id = p_project_id
      and s.end_at is null
      and pr.is_active = true
  );
$function$;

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
    join public.project_guard_supervisors s
      on s.guard_id = a.guard_id
    join public.projects pr
      on pr.id = s.project_id
    join public.guard_assignments ga
      on ga.project_id = s.project_id
     and ga.guard_id = p_guard_id
     and tstzrange(ga.start_at, ga.end_at, '[)')
         && tstzrange(s.start_at, s.end_at, '[)')
    where p.id = (select auth.uid())
      and p.role = 'guard_supervisor'
      and p.is_active = true
      and s.end_at is null
      and pr.is_active = true
  );
$function$;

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
    join public.project_guard_supervisors s
      on s.guard_id = a.guard_id
    join public.projects pr
      on pr.id = s.project_id
    join public.guard_assignments ga
      on ga.project_id = s.project_id
     and ga.id = p_assignment_id
     and tstzrange(ga.start_at, ga.end_at, '[)')
         && tstzrange(s.start_at, s.end_at, '[)')
    where p.id = (select auth.uid())
      and p.role = 'guard_supervisor'
      and p.is_active = true
      and s.end_at is null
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

drop policy if exists "Guard supervisors can view assigned projects"
  on public.projects;

create policy "Guard supervisors can view assigned projects"
  on public.projects
  for select
  to authenticated
  using (private.is_guard_supervisor_project(id));

drop policy if exists "Guard supervisors can view assigned guards"
  on public.guards;

create policy "Guard supervisors can view assigned guards"
  on public.guards
  for select
  to authenticated
  using (private.is_guard_supervisor_guard(id));

drop policy if exists "Guard supervisors can view project assignments"
  on public.guard_assignments;

create policy "Guard supervisors can view project assignments"
  on public.guard_assignments
  for select
  to authenticated
  using (private.is_guard_supervisor_assignment(id));
