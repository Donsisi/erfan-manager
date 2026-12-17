-- Hardened validation for empty or malformed JSON payloads.
create or replace function public.submit_guard_monthly_shift_message(p_rows jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_project_id uuid;
  v_message_id uuid;
  v_row jsonb;
  v_guard_id uuid;
  v_month text;
  v_shift_count integer;
  v_row_order integer := 0;
  v_guard_name text;
begin
  if v_user_id is null then raise exception 'احراز هویت انجام نشده است.'; end if;
  if p_rows is null or jsonb_typeof(p_rows) is distinct from 'array'
     or jsonb_array_length(p_rows) < 1 or jsonb_array_length(p_rows) > 100 then
    raise exception 'تعداد ردیف‌های ارسالی معتبر نیست.';
  end if;
  select a.project_id into v_project_id
  from public.guard_supervisor_accounts a
  join public.profiles p on p.id = a.profile_id
  where a.profile_id = v_user_id and p.role = 'guard_supervisor' and p.is_active = true
  limit 1;
  if v_project_id is null or not private.is_guard_supervisor_project(v_project_id) then
    raise exception 'پروژه فعال سرپرست پیدا نشد.';
  end if;
  insert into public.guard_monthly_shift_messages(project_id, submitted_by)
  values (v_project_id, v_user_id) returning id into v_message_id;
  for v_row in select value from jsonb_array_elements(p_rows)
  loop
    begin
      v_guard_id := (v_row->>'guard_id')::uuid;
      v_month := trim(v_row->>'month_label');
      v_shift_count := (v_row->>'shift_count')::integer;
    exception when others then raise exception 'اطلاعات یکی از ردیف‌ها معتبر نیست.';
    end;
    if v_month is null or v_month !~ '^[0-9]{4}/(0[1-9]|1[0-2])$' then
      raise exception 'ماه باید با قالب سال/ماه مانند ۱۴۰۵/۰۹ وارد شود.';
    end if;
    if v_shift_count is null or v_shift_count < 0 or v_shift_count > 100 then
      raise exception 'تعداد شیفت باید بین صفر تا ۱۰۰ باشد.';
    end if;
    select g.full_name into v_guard_name
    from public.guards g
    where g.id = v_guard_id and g.is_active = true
      and exists (select 1 from public.guard_assignments ga where ga.project_id = v_project_id and ga.guard_id = v_guard_id);
    if v_guard_name is null then raise exception 'نگهبان انتخاب‌شده به پروژه متصل نیست یا فعال نیست.'; end if;
    insert into public.guard_monthly_shift_message_rows(
      message_id, guard_id, guard_name_snapshot, month_label, shift_count, row_order
    ) values (v_message_id, v_guard_id, v_guard_name, v_month, v_shift_count, v_row_order);
    v_row_order := v_row_order + 1;
  end loop;
  return v_message_id;
end;
$function$;
revoke all on function public.submit_guard_monthly_shift_message(jsonb) from public;
grant execute on function public.submit_guard_monthly_shift_message(jsonb) to authenticated;
