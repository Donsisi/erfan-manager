ALTER TABLE public.projects
ADD COLUMN IF NOT EXISTS project_slug text;

ALTER TABLE public.projects
ADD CONSTRAINT projects_project_slug_format_check
CHECK (
  project_slug IS NULL
  OR project_slug ~ '^[a-z0-9]+([.-][a-z0-9]+)*$'
);

CREATE UNIQUE INDEX IF NOT EXISTS projects_project_slug_uidx
ON public.projects (project_slug)
WHERE project_slug IS NOT NULL;
