-- Only the validated RPC may write; authenticated management roles can read.
revoke all on public.guard_monthly_shift_messages from anon, authenticated;
revoke all on public.guard_monthly_shift_message_rows from anon, authenticated;
grant select on public.guard_monthly_shift_messages to authenticated;
grant select on public.guard_monthly_shift_message_rows to authenticated;
revoke all on function public.submit_guard_monthly_shift_message(jsonb) from public, anon;
grant execute on function public.submit_guard_monthly_shift_message(jsonb) to authenticated;
