CREATE OR REPLACE FUNCTION private.is_guard_supervisor_project(p_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.guard_supervisor_accounts a
      ON a.profile_id = p.id
    JOIN public.projects pr
      ON pr.id = a.project_id
    JOIN public.project_guard_supervisors s
      ON s.project_id = a.project_id
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'guard_supervisor'
      AND p.is_active = true
      AND a.project_id = p_project_id
      AND pr.is_active = true
      AND s.start_at <= now()
      AND s.end_at IS NULL
  );
$function$;

CREATE OR REPLACE FUNCTION private.is_guard_supervisor_guard(p_guard_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.guard_supervisor_accounts a
      ON a.profile_id = p.id
    JOIN public.projects pr
      ON pr.id = a.project_id
    JOIN public.project_guard_supervisors s
      ON s.project_id = a.project_id
     AND s.start_at <= now()
     AND s.end_at IS NULL
    JOIN public.guard_assignments ga
      ON ga.project_id = a.project_id
     AND ga.guard_id = p_guard_id
     AND tstzrange(ga.start_at, ga.end_at, '[)')
         && tstzrange(s.start_at, s.end_at, '[)')
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'guard_supervisor'
      AND p.is_active = true
      AND pr.is_active = true
  );
$function$;

CREATE OR REPLACE FUNCTION private.is_guard_supervisor_assignment(p_assignment_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.guard_supervisor_accounts a
      ON a.profile_id = p.id
    JOIN public.projects pr
      ON pr.id = a.project_id
    JOIN public.project_guard_supervisors s
      ON s.project_id = a.project_id
     AND s.start_at <= now()
     AND s.end_at IS NULL
    JOIN public.guard_assignments ga
      ON ga.project_id = a.project_id
     AND ga.id = p_assignment_id
     AND tstzrange(ga.start_at, ga.end_at, '[)')
         && tstzrange(s.start_at, s.end_at, '[)')
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'guard_supervisor'
      AND p.is_active = true
      AND pr.is_active = true
  );
$function$;

DROP POLICY IF EXISTS "Guard supervisors can view own account link"
ON public.guard_supervisor_accounts;

CREATE POLICY "Guard supervisors can view own account link"
ON public.guard_supervisor_accounts
FOR SELECT
TO authenticated
USING (
  profile_id = (SELECT auth.uid())
  AND private.is_guard_supervisor_project(project_id)
);
