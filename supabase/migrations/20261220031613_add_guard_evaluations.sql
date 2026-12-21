-- ============================================================
-- Erfan Manager - Phase 2
-- Guard evaluation, star rating and permanent performance archive
--
-- STATUS: APPLIED to the production Supabase database.
-- Database migration history version: 20261220031613.
-- This file is retained to keep the repository migration history
-- synchronized with the database. Do not apply it again manually.
--
-- Design rules:
--   * Every evaluation is an independent, immutable record.
--     UPDATE and DELETE are blocked by privileges and by trigger.
--   * Rows are written only through submit_guard_evaluation().
--     There is no INSERT privilege on the table.
--   * An inspector can read a project's roster only while he has
--     an ACTIVE patrol, and only through get_inspector_project_roster().
--     No policy is added to guards, guard_assignments or
--     project_guard_supervisors, and guard_private_details is untouched.
--   * No default value for any criterion: the inspector must choose
--     the real situation explicitly.
--
-- Assumptions to confirm (see review notes):
--   A1. "Guard supervisor" = public.project_guard_supervisors
--       (end_at is null = active supervisor).
--   A2. Archive readers: active ceo, active admin, and an inspector
--       for his own evaluations only.
--   A3. Several evaluations of the same guard on the same day are allowed.
--   A4. "Absent from post" = on_post = false.
--
-- Rollback (manual, only while the table is still empty):
--   drop function if exists public.get_guard_evaluation_summary(uuid);
--   drop function if exists public.submit_guard_evaluation(
--     uuid, uuid, boolean, boolean, boolean, boolean, integer, text);
--   drop function if exists public.get_inspector_project_roster(uuid);
--   drop function if exists private.is_inspector_on_active_patrol();
--   drop table if exists public.guard_evaluations;
--   drop function if exists private.prevent_guard_evaluation_mutation();
-- ============================================================

-- ============================================================
-- 1. Table
-- ============================================================

create table if not exists public.guard_evaluations (
  id uuid primary key default gen_random_uuid(),

  guard_id uuid not null
    references public.guards(id) on delete restrict,
  project_id uuid not null
    references public.projects(id) on delete restrict,
  inspector_id uuid not null
    references public.profiles(id) on delete restrict,
  patrol_id uuid not null
    references public.inspection_patrols(id) on delete restrict,
  assignment_id uuid
    references public.guard_assignments(id) on delete restrict,

  -- Criteria. No defaults on purpose.
  appearance_ok boolean not null,
  on_post boolean not null,
  was_asleep boolean not null,
  report_written boolean not null,

  star_rating smallint not null,
  notes text,

  evaluated_at timestamptz not null default now(),
  evaluation_date date generated always as (
    (evaluated_at at time zone 'Asia/Tehran')::date
  ) stored,

  constraint guard_evaluations_star_rating_range
    check (star_rating between 1 and 5),
  constraint guard_evaluations_notes_length
    check (notes is null or char_length(notes) <= 2000)
);

create index if not exists guard_evaluations_guard_idx
  on public.guard_evaluations (guard_id, evaluated_at desc);

create index if not exists guard_evaluations_project_idx
  on public.guard_evaluations (project_id, evaluated_at desc);

create index if not exists guard_evaluations_inspector_idx
  on public.guard_evaluations (inspector_id, evaluated_at desc);

create index if not exists guard_evaluations_patrol_idx
  on public.guard_evaluations (patrol_id);

-- ============================================================
-- 2. Immutability
-- ============================================================

create or replace function private.prevent_guard_evaluation_mutation()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  raise exception 'ارزیابی‌های ثبت‌شده قابل ویرایش یا حذف نیستند.';
end;
$function$;

drop trigger if exists guard_evaluations_block_update_delete
  on public.guard_evaluations;

create trigger guard_evaluations_block_update_delete
  before update or delete on public.guard_evaluations
  for each row
  execute function private.prevent_guard_evaluation_mutation();

drop trigger if exists guard_evaluations_block_truncate
  on public.guard_evaluations;

create trigger guard_evaluations_block_truncate
  before truncate on public.guard_evaluations
  for each statement
  execute function private.prevent_guard_evaluation_mutation();

-- ============================================================
-- 3. Privileges and RLS (read only for clients)
-- ============================================================

alter table public.guard_evaluations enable row level security;

revoke all on table public.guard_evaluations
  from public, anon, authenticated;

grant select on table public.guard_evaluations to authenticated;

drop policy if exists "CEO can view guard evaluations"
  on public.guard_evaluations;

create policy "CEO can view guard evaluations"
  on public.guard_evaluations
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'ceo'
        and p.is_active = true
    )
  );

drop policy if exists "Active admins can view guard evaluations"
  on public.guard_evaluations;

create policy "Active admins can view guard evaluations"
  on public.guard_evaluations
  for select
  to authenticated
  using ((select private.is_active_admin()));

drop policy if exists "Inspectors can view own guard evaluations"
  on public.guard_evaluations;

create policy "Inspectors can view own guard evaluations"
  on public.guard_evaluations
  for select
  to authenticated
  using (
    inspector_id = (select auth.uid())
    and exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'inspector'
        and p.is_active = true
    )
  );

-- ============================================================
-- 4. Helper: active inspector with an active patrol
-- ============================================================

create or replace function private.is_inspector_on_active_patrol()
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.profiles p
    join public.inspection_patrols ip
      on ip.inspector_id = p.id
     and ip.status = 'active'
    where p.id = (select auth.uid())
      and p.role = 'inspector'
      and p.is_active = true
  );
$function$;

revoke all on function private.is_inspector_on_active_patrol()
  from public, anon;

grant execute on function private.is_inspector_on_active_patrol()
  to authenticated;

-- ============================================================
-- 5. Roster of a project for the inspector (restricted columns)
--    Active guards with an active assignment on the project,
--    plus the active project guard supervisor.
-- ============================================================

create or replace function public.get_inspector_project_roster(
  p_project_id uuid
)
returns table (
  guard_id uuid,
  full_name text,
  family_name text,
  personnel_code text,
  assignment_id uuid,
  assignment_type text,
  assignment_start_at timestamptz,
  is_project_supervisor boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $function$
#variable_conflict use_column
begin
  if not (select private.is_inspector_on_active_patrol()) then
    raise exception 'دسترسی غیرمجاز است. ابتدا گشت بازرسی را آغاز کنید.';
  end if;

  if not exists (
    select 1
    from public.projects pr
    where pr.id = p_project_id
      and pr.is_active = true
  ) then
    raise exception 'پروژه انتخاب‌شده معتبر یا فعال نیست.';
  end if;

  return query
  select
    g.id,
    g.full_name::text,
    g.family_name::text,
    g.personnel_code::text,
    a.id,
    a.assignment_type::text,
    a.start_at,
    (s.guard_id is not null)
  from public.guards g
  left join lateral (
    select ga.id, ga.assignment_type, ga.start_at
    from public.guard_assignments ga
    where ga.guard_id = g.id
      and ga.project_id = p_project_id
      and ga.end_at is null
    order by ga.start_at desc
    limit 1
  ) a on true
  left join (
    select pgs.guard_id
    from public.project_guard_supervisors pgs
    where pgs.project_id = p_project_id
      and pgs.end_at is null
  ) s on s.guard_id = g.id
  where g.is_active = true
    and (a.id is not null or s.guard_id is not null)
  order by
    (s.guard_id is not null) desc,
    g.family_name nulls last,
    g.full_name;
end;
$function$;

revoke all on function public.get_inspector_project_roster(uuid)
  from public, anon;

grant execute on function public.get_inspector_project_roster(uuid)
  to authenticated;

-- ============================================================
-- 6. Submit one evaluation (the only write path)
-- ============================================================

create or replace function public.submit_guard_evaluation(
  p_project_id uuid,
  p_guard_id uuid,
  p_appearance_ok boolean,
  p_on_post boolean,
  p_was_asleep boolean,
  p_report_written boolean,
  p_star_rating integer,
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := (select auth.uid());
  v_patrol_id uuid;
  v_assignment_id uuid;
  v_is_supervisor boolean;
  v_notes text;
  v_evaluation_id uuid;
begin
  if v_user_id is null then
    raise exception 'ورود به سامانه الزامی است.';
  end if;

  if not exists (
    select 1
    from public.profiles p
    where p.id = v_user_id
      and p.role = 'inspector'
      and p.is_active = true
  ) then
    raise exception 'دسترسی غیرمجاز است.';
  end if;

  select ip.id
    into v_patrol_id
  from public.inspection_patrols ip
  where ip.inspector_id = v_user_id
    and ip.status = 'active'
  limit 1;

  if v_patrol_id is null then
    raise exception 'برای ثبت ارزیابی ابتدا گشت بازرسی را آغاز کنید.';
  end if;

  if p_project_id is null or p_guard_id is null then
    raise exception 'پروژه و نگهبان باید مشخص باشند.';
  end if;

  if p_appearance_ok is null
     or p_on_post is null
     or p_was_asleep is null
     or p_report_written is null then
    raise exception 'وضعیت هر چهار معیار باید انتخاب شود.';
  end if;

  if p_star_rating is null or p_star_rating < 1 or p_star_rating > 5 then
    raise exception 'امتیاز باید بین ۱ تا ۵ باشد.';
  end if;

  v_notes := nullif(btrim(coalesce(p_notes, '')), '');

  if v_notes is not null and char_length(v_notes) > 2000 then
    raise exception 'توضیحات تکمیلی بیش از حد طولانی است.';
  end if;

  if not exists (
    select 1
    from public.projects pr
    where pr.id = p_project_id
      and pr.is_active = true
  ) then
    raise exception 'پروژه انتخاب‌شده معتبر یا فعال نیست.';
  end if;

  if not exists (
    select 1
    from public.guards g
    where g.id = p_guard_id
      and g.is_active = true
  ) then
    raise exception 'فقط نگهبان فعال قابل ارزیابی است.';
  end if;

  select ga.id
    into v_assignment_id
  from public.guard_assignments ga
  where ga.guard_id = p_guard_id
    and ga.project_id = p_project_id
    and ga.end_at is null
  order by ga.start_at desc
  limit 1;

  select exists (
    select 1
    from public.project_guard_supervisors pgs
    where pgs.project_id = p_project_id
      and pgs.guard_id = p_guard_id
      and pgs.end_at is null
  )
  into v_is_supervisor;

  if v_assignment_id is null and not v_is_supervisor then
    raise exception 'این نگهبان در حال حاضر به پروژه انتخاب‌شده متصل نیست.';
  end if;

  insert into public.guard_evaluations (
    guard_id,
    project_id,
    inspector_id,
    patrol_id,
    assignment_id,
    appearance_ok,
    on_post,
    was_asleep,
    report_written,
    star_rating,
    notes
  )
  values (
    p_guard_id,
    p_project_id,
    v_user_id,
    v_patrol_id,
    v_assignment_id,
    p_appearance_ok,
    p_on_post,
    p_was_asleep,
    p_report_written,
    p_star_rating::smallint,
    v_notes
  )
  returning id into v_evaluation_id;

  return v_evaluation_id;
end;
$function$;

revoke all on function public.submit_guard_evaluation(
  uuid, uuid, boolean, boolean, boolean, boolean, integer, text
) from public, anon;

grant execute on function public.submit_guard_evaluation(
  uuid, uuid, boolean, boolean, boolean, boolean, integer, text
) to authenticated;

-- ============================================================
-- 7. Per-guard summary, computed from real records only.
--    SECURITY INVOKER: RLS above decides which rows are counted.
-- ============================================================

create or replace function public.get_guard_evaluation_summary(
  p_guard_id uuid
)
returns table (
  total_evaluations integer,
  average_rating numeric,
  last_rating smallint,
  last_evaluated_at timestamptz,
  on_post_count integer,
  not_on_post_count integer,
  asleep_count integer,
  report_written_count integer,
  report_written_percent numeric,
  inappropriate_appearance_count integer,
  evaluated_projects_count integer
)
language sql
stable
security invoker
set search_path = ''
as $function$
  select
    count(*)::integer,
    round(avg(e.star_rating)::numeric, 2),
    (array_agg(e.star_rating order by e.evaluated_at desc))[1],
    max(e.evaluated_at),
    (count(*) filter (where e.on_post))::integer,
    (count(*) filter (where not e.on_post))::integer,
    (count(*) filter (where e.was_asleep))::integer,
    (count(*) filter (where e.report_written))::integer,
    case
      when count(*) = 0 then null
      else round(
        100.0 * (count(*) filter (where e.report_written)) / count(*),
        1
      )
    end,
    (count(*) filter (where not e.appearance_ok))::integer,
    count(distinct e.project_id)::integer
  from public.guard_evaluations e
  where e.guard_id = p_guard_id;
$function$;

revoke all on function public.get_guard_evaluation_summary(uuid)
  from public, anon;

grant execute on function public.get_guard_evaluation_summary(uuid)
  to authenticated;
