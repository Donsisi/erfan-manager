-- Harden default EXECUTE privileges for functions created by postgres.
-- A schema-level REVOKE cannot remove the global PUBLIC default grant.

ALTER DEFAULT PRIVILEGES
FOR ROLE postgres
REVOKE EXECUTE ON FUNCTIONS
FROM PUBLIC;

ALTER DEFAULT PRIVILEGES
FOR ROLE postgres
IN SCHEMA public
REVOKE EXECUTE ON FUNCTIONS
FROM anon, authenticated;

-- Internal trigger function; not an RPC endpoint.
-- Existing trigger remains attached and enabled.

REVOKE ALL PRIVILEGES
ON FUNCTION public.protect_inspection_patrol()
FROM PUBLIC, anon, authenticated, service_role;

COMMENT ON FUNCTION public.protect_inspection_patrol()
IS 'Internal trigger function; EXECUTE is restricted to its owner.';
