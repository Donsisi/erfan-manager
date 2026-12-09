create table if not exists public.project_guard_supervisors (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete restrict,
  guard_id uuid not null references public.guards(id) on delete restrict,
  start_at timestamptz not null default now(),
  end_at timestamptz,
  assigned_by uuid references public.profiles(id) on delete set null,
  reason text,
  created_at timestamptz not null default now(),
  constraint project_guard_supervisors_valid_dates
    check (end_at is null or end_at > start_at)
);

create unique index if not exists project_guard_supervisors_one_active_per_project
  on public.project_guard_supervisors(project_id)
  where end_at is null;

create index if not exists project_guard_supervisors_guard_history_idx
  on public.project_guard_supervisors(guard_id, start_at desc);

alter table public.project_guard_supervisors enable row level security;

drop policy if exists "CEO can manage project guard supervisors"
  on public.project_guard_supervisors;

create policy "CEO can manage project guard supervisors"
  on public.project_guard_supervisors
  for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'ceo'
        and p.is_active = true
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'ceo'
        and p.is_active = true
    )
  );

grant select, insert, update, delete
  on public.project_guard_supervisors to authenticated;

create or replace function public.assign_project_guard_supervisor(
  p_project_id uuid,
  p_guard_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid;
  v_now timestamptz := now();
  v_assignment_id uuid;
begin
  v_user_id := (select auth.uid());

  if not exists (
    select 1 from public.profiles p
    where p.id = v_user_id
      and p.role = 'ceo'
      and p.is_active = true
  ) then
    raise exception 'دسترسی غیرمجاز است.';
  end if;

  perform 1 from public.projects p
  where p.id = p_project_id
  for update;

  if not found then
    raise exception 'پروژه موردنظر پیدا نشد.';
  end if;

  if not exists (
    select 1 from public.guards g
    where g.id = p_guard_id
      and g.is_active = true
  ) then
    raise exception 'فقط نگهبان فعال قابل انتخاب است.';
  end if;

  update public.project_guard_supervisors
  set end_at = v_now
  where project_id = p_project_id
    and end_at is null;

  insert into public.project_guard_supervisors (
    project_id, guard_id, start_at, assigned_by
  )
  values (
    p_project_id, p_guard_id, v_now, v_user_id
  )
  returning id into v_assignment_id;

  return v_assignment_id;
end;
$function$;

revoke all on function public.assign_project_guard_supervisor(uuid, uuid)
  from public, anon;

grant execute on function public.assign_project_guard_supervisor(uuid, uuid)
  to authenticated;
