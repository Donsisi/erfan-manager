begin;

create policy "Staff can view own command reports"
on public.command_reports
for select
to authenticated
using (
  submitted_by = (select auth.uid())
  and exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.is_active = true
      and p.role in ('administrator', 'accountant', 'clerk')
  )
);

create or replace function public.submit_staff_command_report(
  p_command_id uuid,
  p_report_text text,
  p_result text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_role text;
  v_command public.commands%rowtype;
  v_report_id uuid;
  v_report_status text;
  v_report_text text := nullif(btrim(p_report_text), '');
  v_result text := nullif(btrim(p_result), '');
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if v_report_text is null then
    raise exception 'Report text is required';
  end if;

  select p.role
    into v_role
  from public.profiles p
  where p.id = v_user_id
    and p.is_active = true;

  if v_role is null or v_role not in ('administrator', 'accountant', 'clerk') then
    raise exception 'Role is not allowed to submit staff command reports';
  end if;

  select c.*
    into v_command
  from public.commands c
  where c.id = p_command_id
    and c.assigned_to = v_user_id
  for update;

  if not found then
    raise exception 'Command not found or not assigned to current user';
  end if;

  if v_command.status not in ('new', 'referred', 'in_progress', 'returned') then
    raise exception 'Command is not in a submittable status';
  end if;

  select cr.id, cr.review_status
    into v_report_id, v_report_status
  from public.command_reports cr
  where cr.command_id = p_command_id
    and cr.submitted_by = v_user_id
  order by cr.created_at desc
  limit 1
  for update;

  if v_report_id is not null then
    if v_report_status <> 'returned' then
      raise exception 'A report already exists and is not returned for revision';
    end if;

    update public.command_reports
    set report_text = v_report_text,
        result = v_result,
        review_status = 'pending',
        review_note = null,
        reviewed_by = null,
        reviewed_at = null,
        created_at = now()
    where id = v_report_id;
  else
    insert into public.command_reports (
      command_id, submitted_by, report_text, result
    )
    values (
      p_command_id, v_user_id, v_report_text, v_result
    )
    returning id into v_report_id;
  end if;

  update public.commands
  set status = 'submitted'
  where id = p_command_id
    and assigned_to = v_user_id;

  return v_report_id;
end;
$function$;

revoke all on function public.submit_staff_command_report(uuid, text, text) from public;
revoke all on function public.submit_staff_command_report(uuid, text, text) from anon;
grant execute on function public.submit_staff_command_report(uuid, text, text) to authenticated;

commit;
