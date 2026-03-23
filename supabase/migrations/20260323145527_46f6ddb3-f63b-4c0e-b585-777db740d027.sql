
-- 2. Create pipeline_leads table
CREATE TABLE public.pipeline_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company text NOT NULL,
  contact_name text,
  street text,
  house_number text,
  postcode text,
  city text,
  email text,
  phone text,
  website text,
  source text NOT NULL DEFAULT 'Handmatig',
  status text NOT NULL DEFAULT 'cold_lead',
  score integer NOT NULL DEFAULT 0,
  pipeline_value numeric NOT NULL DEFAULT 0,
  follow_up_date date,
  demo_date timestamptz,
  demo_location text,
  last_contact_date timestamptz,
  notes text,
  assigned_to text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pipeline_leads ENABLE ROW LEVEL SECURITY;

-- 3. Create sales_team table
CREATE TABLE public.sales_team (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  email text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sales_team ENABLE ROW LEVEL SECURITY;

-- 4. Create lead_activities table
CREATE TABLE public.lead_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES public.pipeline_leads(id) ON DELETE CASCADE,
  activity_type text NOT NULL DEFAULT 'note',
  description text,
  performed_by uuid REFERENCES public.sales_team(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.lead_activities ENABLE ROW LEVEL SECURITY;

-- 5. Create chat_leads table
CREATE TABLE public.chat_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text,
  email text,
  conversation_summary text,
  language text DEFAULT 'nl',
  messages jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.chat_leads ENABLE ROW LEVEL SECURITY;

-- 6. Create is_sales_with_access function
CREATE OR REPLACE FUNCTION public.is_sales_with_access(_user_id uuid, _status text, _assigned_to text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT has_role(_user_id, 'sales'::app_role) AND (
    _status IN ('cold_lead', 'warm_lead', 'no_answer', 'not_interested') OR
    _assigned_to = (SELECT name FROM public.sales_team WHERE user_id = _user_id LIMIT 1)
  )
$$;

-- 7. Triggers for updated_at
CREATE TRIGGER update_pipeline_leads_updated_at
  BEFORE UPDATE ON public.pipeline_leads
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_chat_leads_updated_at
  BEFORE UPDATE ON public.chat_leads
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 8. RLS Policies for pipeline_leads
CREATE POLICY "Admins full access to pipeline_leads" ON public.pipeline_leads
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'platform_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Sales can view accessible leads" ON public.pipeline_leads
  FOR SELECT TO authenticated
  USING (is_sales_with_access(auth.uid(), status, assigned_to));

CREATE POLICY "Sales can insert leads" ON public.pipeline_leads
  FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'sales'::app_role));

CREATE POLICY "Sales can update accessible leads" ON public.pipeline_leads
  FOR UPDATE TO authenticated
  USING (is_sales_with_access(auth.uid(), status, assigned_to));

-- 9. RLS Policies for lead_activities
CREATE POLICY "Admins full access to lead_activities" ON public.lead_activities
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'platform_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Sales can insert activities" ON public.lead_activities
  FOR INSERT TO authenticated
  WITH CHECK (has_role(auth.uid(), 'sales'::app_role));

CREATE POLICY "Sales can view activities for accessible leads" ON public.lead_activities
  FOR SELECT TO authenticated
  USING (
    has_role(auth.uid(), 'sales'::app_role) AND
    EXISTS (
      SELECT 1 FROM public.pipeline_leads pl
      WHERE pl.id = lead_id AND is_sales_with_access(auth.uid(), pl.status, pl.assigned_to)
    )
  );

-- 10. RLS Policies for sales_team
CREATE POLICY "Admins full access to sales_team" ON public.sales_team
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'platform_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Sales can view team" ON public.sales_team
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'sales'::app_role));

-- 11. RLS Policies for chat_leads
CREATE POLICY "Admins full access to chat_leads" ON public.chat_leads
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'platform_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Anyone can insert chat_leads" ON public.chat_leads
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);
