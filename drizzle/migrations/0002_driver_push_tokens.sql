CREATE TABLE public.driver_push_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  driver_id uuid NOT NULL REFERENCES public.drivers(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  token text NOT NULL UNIQUE,
  platform text NOT NULL DEFAULT 'ios' CHECK (platform IN ('ios')),
  environment text CHECK (environment IN ('production','sandbox')),
  locale text CHECK (locale IN ('nl','en','fr')),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX driver_push_tokens_driver_idx ON public.driver_push_tokens(driver_id);

GRANT SELECT, INSERT, DELETE ON public.driver_push_tokens TO authenticated;
GRANT UPDATE (driver_id, locale, last_seen_at) ON public.driver_push_tokens TO authenticated;
GRANT ALL ON public.driver_push_tokens TO service_role;
ALTER TABLE public.driver_push_tokens ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Drivers read own push tokens" ON public.driver_push_tokens
  FOR SELECT TO authenticated USING (user_id = auth.uid());
CREATE POLICY "Drivers insert own push tokens" ON public.driver_push_tokens
  FOR INSERT TO authenticated WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (SELECT 1 FROM public.drivers d WHERE d.id = driver_id AND d.user_id = auth.uid())
  );
CREATE POLICY "Drivers update own push tokens" ON public.driver_push_tokens
  FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (
    user_id = auth.uid()
    AND EXISTS (SELECT 1 FROM public.drivers d WHERE d.id = driver_id AND d.user_id = auth.uid())
  );
CREATE POLICY "Drivers delete own push tokens" ON public.driver_push_tokens
  FOR DELETE TO authenticated USING (user_id = auth.uid());

-- Outbox of push jobs; only the backend reads/writes it
CREATE TABLE public.driver_push_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ride_id uuid NOT NULL,
  driver_id uuid NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','skipped','failed')),
  detail text,
  created_at timestamptz NOT NULL DEFAULT now(),
  processed_at timestamptz
);
CREATE INDEX driver_push_queue_pending_idx ON public.driver_push_queue(status, created_at);
GRANT ALL ON public.driver_push_queue TO service_role;
ALTER TABLE public.driver_push_queue ENABLE ROW LEVEL SECURITY;

-- Push on assignment by someone other than the assigned driver
CREATE OR REPLACE FUNCTION public.notify_driver_assignment_push()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_driver_user uuid;
  v_job uuid;
BEGIN
  BEGIN
    IF NEW.driver_id IS NULL OR NEW.ride_status::text <> 'assigned' THEN
      RETURN NEW;
    END IF;
    IF TG_OP = 'UPDATE' THEN
      IF NOT (
        NEW.driver_id IS DISTINCT FROM OLD.driver_id
        OR (OLD.ride_status::text = 'draft' AND OLD.driver_id IS NOT NULL)
      ) THEN
        RETURN NEW;
      END IF;
    END IF;

    SELECT user_id INTO v_driver_user FROM public.drivers WHERE id = NEW.driver_id;
    IF v_driver_user IS NOT NULL AND auth.uid() IS NOT DISTINCT FROM v_driver_user THEN
      RETURN NEW; -- change by the assigned driver himself (pool claim / own ride)
    END IF;
    IF NOT EXISTS (SELECT 1 FROM public.driver_push_tokens WHERE driver_id = NEW.driver_id) THEN
      RETURN NEW;
    END IF;

    INSERT INTO public.driver_push_queue(ride_id, driver_id)
    VALUES (NEW.id, NEW.driver_id) RETURNING id INTO v_job;

    -- The request carries only the job id; content is loaded server-side.
    PERFORM net.http_post(
      url := 'https://sbehsnndszeamowstrya.supabase.co/functions/v1/send-driver-push',
      headers := jsonb_build_object('Content-Type','application/json'),
      body := jsonb_build_object('job_id', v_job)
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE LOG 'notify_driver_assignment_push failed: %', SQLERRM;
  END;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.notify_driver_assignment_push() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER rides_notify_driver_assignment_push
AFTER INSERT OR UPDATE OF driver_id, ride_status ON public.rides
FOR EACH ROW EXECUTE FUNCTION public.notify_driver_assignment_push();