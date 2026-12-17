-- Extend guards with additional non-sensitive information.
-- Private national identifiers are stored separately.

ALTER TABLE public.guards
  ADD COLUMN IF NOT EXISTS father_name text,
  ADD COLUMN IF NOT EXISTS phone2 text,
  ADD COLUMN IF NOT EXISTS workplace text,
  ADD COLUMN IF NOT EXISTS branch text;

CREATE TABLE IF NOT EXISTS public.guard_private_details (
  guard_id uuid PRIMARY KEY REFERENCES public.guards(id) ON DELETE RESTRICT,
  national_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.guard_private_details ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.guard_private_details FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.guard_private_details TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.guard_private_details TO service_role;

DROP POLICY IF EXISTS "CEO can manage private guard details" ON public.guard_private_details;

CREATE POLICY "CEO can manage private guard details"
  ON public.guard_private_details
  FOR ALL
  TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = (SELECT auth.uid()) AND profiles.role = 'ceo' AND profiles.is_active = true))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles WHERE profiles.id = (SELECT auth.uid()) AND profiles.role = 'ceo' AND profiles.is_active = true));

COMMENT ON TABLE public.guard_private_details IS 'Sensitive guard personal details. Accessible only to active CEOs.';
