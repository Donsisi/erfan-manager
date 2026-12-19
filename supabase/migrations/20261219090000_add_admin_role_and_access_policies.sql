
-- ============================================================
-- Erfan Manager
-- Add independent organization admin role and access policies
-- ============================================================

-- 1. Add admin role to profiles
ALTER TABLE public.profiles
DROP CONSTRAINT IF EXISTS profiles_valid_role;

ALTER TABLE public.profiles
ADD CONSTRAINT profiles_valid_role
CHECK (
  role = ANY (
    ARRAY[
      'ceo',
      'admin',
      'inspector',
      'administrator',
      'accountant',
      'shift_manager',
      'clerk',
      'project_supervisor',
      'project_representative',
      'guard_supervisor'
    ]
  )
);

-- ============================================================
-- 2. Admin access helper
-- ============================================================

CREATE OR REPLACE FUNCTION private.is_active_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND p.role = 'admin'
      AND p.is_active = true
  );
$function$;

REVOKE ALL ON FUNCTION private.is_active_admin() FROM PUBLIC;

GRANT EXECUTE ON FUNCTION private.is_active_admin()
TO authenticated;

-- ============================================================
-- 3. Profiles: organization-wide read only
-- ============================================================

CREATE POLICY "Active admins can view organization profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING ((SELECT private.is_active_admin()));

-- ============================================================
-- 4. Projects: view, create and update
-- ============================================================

CREATE POLICY "Active admins can view projects"
ON public.projects
FOR SELECT
TO authenticated
USING ((SELECT private.is_active_admin()));

CREATE POLICY "Active admins can create projects"
ON public.projects
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_active_admin()));

CREATE POLICY "Active admins can update projects"
ON public.projects
FOR UPDATE
TO authenticated
USING ((SELECT private.is_active_admin()))
WITH CHECK ((SELECT private.is_active_admin()));

-- ============================================================
-- 5. Guards: view, create and update
-- guard_private_details remains CEO-only.
-- ============================================================

CREATE POLICY "Active admins can view guards"
ON public.guards
FOR SELECT
TO authenticated
USING ((SELECT private.is_active_admin()));

CREATE POLICY "Active admins can create guards"
ON public.guards
FOR INSERT
TO authenticated
WITH CHECK ((SELECT private.is_active_admin()));

CREATE POLICY "Active admins can update guards"
ON public.guards
FOR UPDATE
TO authenticated
USING ((SELECT private.is_active_admin()))
WITH CHECK ((SELECT private.is_active_admin()));

-- ============================================================
-- 6. Commands: view and create only
-- ============================================================

CREATE POLICY "Active admins can view commands"
ON public.commands
FOR SELECT
TO authenticated
USING ((SELECT private.is_active_admin()));

CREATE POLICY "Active admins can create commands"
ON public.commands
FOR INSERT
TO authenticated
WITH CHECK (
  created_by = (SELECT auth.uid())
  AND (SELECT private.is_active_admin())
);

-- ============================================================
-- 7. Command reports: read only
-- ============================================================

CREATE POLICY "Active admins can view command reports"
ON public.command_reports
FOR SELECT
TO authenticated
USING ((SELECT private.is_active_admin()));

-- ============================================================
-- 8. Attendance: read only
-- ============================================================

CREATE POLICY "Active admins can view all attendance"
ON public.attendance_records
FOR SELECT
TO authenticated
USING ((SELECT private.is_active_admin()));

-- ============================================================
-- 9. Activity logs: read only
-- ============================================================

CREATE POLICY "Active admins can view activity logs"
ON public.activity_logs
FOR SELECT
TO authenticated
USING ((SELECT private.is_active_admin()));

-- ============================================================
-- 10. Inspection reports and patrols: read only
-- ============================================================

CREATE POLICY "Active admins can view inspection reports"
ON public.inspection_reports
FOR SELECT
TO authenticated
USING ((SELECT private.is_active_admin()));

CREATE POLICY "Active admins can view inspection patrols"
ON public.inspection_patrols
FOR SELECT
TO authenticated
USING ((SELECT private.is_active_admin()));

-- ============================================================
-- 11. Project tickets: read only for direct table access
-- ============================================================

CREATE POLICY "Active admins can view project tickets"
ON public.project_tickets
FOR SELECT
TO authenticated
USING ((SELECT private.is_active_admin()));

-- ============================================================
-- 12. Restricted admin ticket update function
-- Admin can only update status, priority and updated_at.
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_update_project_ticket(
  p_ticket_id uuid,
  p_status text,
  p_priority text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_user_id uuid;
  v_updated_count integer;
BEGIN
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = v_user_id
      AND p.role = 'admin'
      AND p.is_active = true
  ) THEN
    RAISE EXCEPTION 'Active admin access required';
  END IF;

  IF p_ticket_id IS NULL THEN
    RAISE EXCEPTION 'Invalid ticket ID';
  END IF;

  IF p_status IS NULL
    OR p_status NOT IN ('open', 'in_progress', 'waiting', 'closed')
  THEN
    RAISE EXCEPTION 'Invalid ticket status';
  END IF;

  IF p_priority IS NULL
    OR p_priority NOT IN ('low', 'normal', 'high', 'urgent')
  THEN
    RAISE EXCEPTION 'Invalid ticket priority';
  END IF;

  UPDATE public.project_tickets
  SET
    status = p_status,
    priority = p_priority,
    updated_at = now()
  WHERE id = p_ticket_id;

  GET DIAGNOSTICS v_updated_count = ROW_COUNT;

  IF v_updated_count = 0 THEN
    RAISE EXCEPTION 'Ticket not found';
  END IF;

  RETURN true;
END;
$function$;

REVOKE ALL
ON FUNCTION public.admin_update_project_ticket(uuid, text, text)
FROM PUBLIC, anon;

GRANT EXECUTE
ON FUNCTION public.admin_update_project_ticket(uuid, text, text)
TO authenticated;

-- ============================================================
-- 13. Ticket messages: view and send only
-- ============================================================

CREATE POLICY "Active admins can view ticket messages"
ON public.ticket_messages
FOR SELECT
TO authenticated
USING ((SELECT private.is_active_admin()));

CREATE POLICY "Active admins can send ticket messages"
ON public.ticket_messages
FOR INSERT
TO authenticated
WITH CHECK (
  sender_id = (SELECT auth.uid())
  AND (SELECT private.is_active_admin())
  AND EXISTS (
    SELECT 1
    FROM public.project_tickets t
    WHERE t.id = ticket_messages.ticket_id
      AND t.status <> 'closed'
  )
);

-- ============================================================
-- 14. Guard work reports and monthly shift messages
-- Review permissions remain restricted to CEO and shift manager.
-- ============================================================

CREATE OR REPLACE FUNCTION private.can_view_guard_work_reports(
  p_project_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.projects pr
      ON pr.id = p_project_id
    WHERE p.id = (SELECT auth.uid())
      AND p.is_active = true
      AND pr.is_active = true
      AND (
        p.role IN ('ceo', 'shift_manager', 'admin')
        OR (
          p.role = 'guard_supervisor'
          AND private.is_guard_supervisor_project(p_project_id)
        )
      )
  );
$function$;

-- ============================================================
-- End of migration
-- ============================================================
