create table if not exists public.guard_monthly_shift_messages (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete restrict,
  submitted_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.guard_monthly_shift_message_rows (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.guard_monthly_shift_messages(id) on delete cascade,
  guard_id uuid not null references public.guards(id) on delete restrict,
  guard_name_snapshot text not null,
  month_label text not null check (month_label ~ '^[0-9]{4}/(0[1-9]|1[0-2])$'),
  shift_count integer not null check (shift_count >= 0 and shift_count <= 100),
  row_order integer not null default 0 check (row_order >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_guard_monthly_shift_messages_project_created
  on public.guard_monthly_shift_messages(project_id, created_at desc);
create index if not exists idx_guard_monthly_shift_message_rows_message_order
  on public.guard_monthly_shift_message_rows(message_id, row_order);

alter table public.guard_monthly_shift_messages enable row level security;
alter table public.guard_monthly_shift_message_rows enable row level security;
grant select, insert on public.guard_monthly_shift_messages to authenticated;
grant select, insert on public.guard_monthly_shift_message_rows to authenticated;

drop policy if exists "Supervisors create monthly shift messages" on public.guard_monthly_shift_messages;
create policy "Supervisors create monthly shift messages"
on public.guard_monthly_shift_messages for insert to authenticated
with check (submitted_by = (select auth.uid()) and private.is_guard_supervisor_project(project_id));

drop policy if exists "Authorized users view monthly shift messages" on public.guard_monthly_shift_messages;
create policy "Authorized users view monthly shift messages"
on public.guard_monthly_shift_messages for select to authenticated
using (private.can_view_guard_work_reports(project_id));

drop policy if exists "Supervisors add rows to own monthly shift messages" on public.guard_monthly_shift_message_rows;
create policy "Supervisors add rows to own monthly shift messages"
on public.guard_monthly_shift_message_rows for insert to authenticated
with check (
  exists (
    select 1 from public.guard_monthly_shift_messages m
    where m.id = message_id and m.submitted_by = (select auth.uid())
      and private.is_guard_supervisor_project(m.project_id)
  )
  and exists (
    select 1 from public.guard_assignments ga
    join public.guard_monthly_shift_messages m on m.project_id = ga.project_id
    where m.id = message_id and ga.guard_id = guard_monthly_shift_message_rows.guard_id
  )
);

drop policy if exists "Authorized users view monthly shift message rows" on public.guard_monthly_shift_message_rows;
create policy "Authorized users view monthly shift message rows"
on public.guard_monthly_shift_message_rows for select to authenticated
using (
  exists (
    select 1 from public.guard_monthly_shift_messages m
    where m.id = message_id and private.can_view_guard_work_reports(m.project_id)
  )
);
