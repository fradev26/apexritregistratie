ALTER TABLE public.manual_subscription_audit DROP CONSTRAINT IF EXISTS manual_subscription_audit_action_check;
ALTER TABLE public.manual_subscription_audit ADD CONSTRAINT manual_subscription_audit_action_check
  CHECK (action = ANY (ARRAY['create','update','cancel','expire','pause','resume','admin_pause','admin_resume','admin_cancel']));