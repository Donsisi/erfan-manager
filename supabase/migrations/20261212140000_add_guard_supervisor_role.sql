alter table public.profiles
  drop constraint if exists profiles_valid_role;

alter table public.profiles
  add constraint profiles_valid_role
  check (
    role in (
      'ceo',
      'inspector',
      'administrator',
      'accountant',
      'shift_manager',
      'clerk',
      'project_supervisor',
      'project_representative',
      'guard_supervisor'
    )
  );
