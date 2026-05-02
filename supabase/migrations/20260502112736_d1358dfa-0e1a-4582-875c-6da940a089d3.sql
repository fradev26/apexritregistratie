-- Idempotency lookup index voor chiron-proxy
CREATE INDEX IF NOT EXISTS idx_chiron_api_calls_idempotency
  ON public.chiron_api_calls (company_id, ritnummer, direction, created_at DESC)
  WHERE success = true;