-- Writes are performed only by the validated SECURITY DEFINER RPC.
revoke insert on public.guard_monthly_shift_messages from authenticated;
revoke insert on public.guard_monthly_shift_message_rows from authenticated;
drop policy if exists "Supervisors create monthly shift messages" on public.guard_monthly_shift_messages;
drop policy if exists "Supervisors add rows to own monthly shift messages" on public.guard_monthly_shift_message_rows;
