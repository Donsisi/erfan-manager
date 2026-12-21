-- Add an index for assignment-based guard evaluation lookups.
-- Already applied to the production database as migration:
-- 20261220031659_add_guard_evaluations_assignment_index

CREATE INDEX IF NOT EXISTS guard_evaluations_assignment_idx
ON public.guard_evaluations (assignment_id);
