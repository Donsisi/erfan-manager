CREATE OR REPLACE FUNCTION private.is_project_member(p_project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    EXISTS (
      SELECT 1
      FROM public.project_members AS pm
      JOIN public.profiles AS p
        ON p.id = pm.user_id
      WHERE pm.project_id = p_project_id
        AND pm.user_id = (SELECT auth.uid())
        AND pm.is_active = true
        AND p.is_active = true
    )
    OR
    EXISTS (
      SELECT 1
      FROM public.project_representatives AS pr
      JOIN public.profiles AS p
        ON p.id = pr.linked_profile_id
      WHERE pr.project_id = p_project_id
        AND pr.linked_profile_id = (SELECT auth.uid())
        AND pr.is_active = true
        AND p.is_active = true
        AND p.role = 'project_representative'
    );
$function$;
