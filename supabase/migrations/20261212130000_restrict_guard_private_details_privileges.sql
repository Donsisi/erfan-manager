-- Restrict private guard details table privileges.
-- Keep CRUD access for authenticated users subject to RLS.
-- Keep CRUD access for service_role for server-side CEO-authorized actions.

REVOKE ALL ON TABLE public.guard_private_details
FROM anon, authenticated, service_role;

GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.guard_private_details
TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.guard_private_details
TO service_role;
