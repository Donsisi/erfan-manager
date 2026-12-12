ALTER TABLE public.project_tickets
  ADD COLUMN IF NOT EXISTS ai_department text,
  ADD COLUMN IF NOT EXISTS ai_request_type text,
  ADD COLUMN IF NOT EXISTS ai_sentiment text,
  ADD COLUMN IF NOT EXISTS ai_escalation_required boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ai_summary text;

ALTER TABLE public.project_tickets
  DROP CONSTRAINT IF EXISTS project_tickets_ai_department_check,
  ADD CONSTRAINT project_tickets_ai_department_check
    CHECK (ai_department IS NULL OR ai_department IN (
      'hr_operations',
      'technical_equipment',
      'finance_billing',
      'legal_contracts',
      'quality_control',
      'executive_office'
    )),
  DROP CONSTRAINT IF EXISTS project_tickets_ai_request_type_check,
  ADD CONSTRAINT project_tickets_ai_request_type_check
    CHECK (ai_request_type IS NULL OR ai_request_type IN (
      'incident_report',
      'service_request',
      'complaint',
      'inquiry',
      'suggestion'
    )),
  DROP CONSTRAINT IF EXISTS project_tickets_ai_sentiment_check,
  ADD CONSTRAINT project_tickets_ai_sentiment_check
    CHECK (ai_sentiment IS NULL OR ai_sentiment IN (
      'positive',
      'neutral',
      'negative',
      'severely_negative'
    ));
