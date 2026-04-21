-- 1. lead_categories
CREATE TABLE public.lead_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  color TEXT NOT NULL DEFAULT '#6366f1',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.lead_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage categories" ON public.lead_categories
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'platform_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Sales view categories" ON public.lead_categories
  FOR SELECT TO authenticated
  USING (has_role(auth.uid(), 'sales'::app_role));

-- 2. lead_category_assignments
CREATE TABLE public.lead_category_assignments (
  lead_id UUID NOT NULL REFERENCES public.pipeline_leads(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.lead_categories(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (lead_id, category_id)
);
ALTER TABLE public.lead_category_assignments ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_lca_lead ON public.lead_category_assignments(lead_id);
CREATE INDEX idx_lca_category ON public.lead_category_assignments(category_id);

CREATE POLICY "Admins manage assignments" ON public.lead_category_assignments
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'platform_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Sales view accessible assignments" ON public.lead_category_assignments
  FOR SELECT TO authenticated
  USING (
    has_role(auth.uid(), 'sales'::app_role)
    AND EXISTS (
      SELECT 1 FROM public.pipeline_leads pl
      WHERE pl.id = lead_category_assignments.lead_id
        AND is_sales_with_access(auth.uid(), pl.status, pl.assigned_to)
    )
  );

CREATE POLICY "Sales manage accessible assignments" ON public.lead_category_assignments
  FOR INSERT TO authenticated
  WITH CHECK (
    has_role(auth.uid(), 'sales'::app_role)
    AND EXISTS (
      SELECT 1 FROM public.pipeline_leads pl
      WHERE pl.id = lead_category_assignments.lead_id
        AND is_sales_with_access(auth.uid(), pl.status, pl.assigned_to)
    )
  );

CREATE POLICY "Sales delete accessible assignments" ON public.lead_category_assignments
  FOR DELETE TO authenticated
  USING (
    has_role(auth.uid(), 'sales'::app_role)
    AND EXISTS (
      SELECT 1 FROM public.pipeline_leads pl
      WHERE pl.id = lead_category_assignments.lead_id
        AND is_sales_with_access(auth.uid(), pl.status, pl.assigned_to)
    )
  );

-- 3. lead_notes
CREATE TABLE public.lead_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id UUID NOT NULL REFERENCES public.pipeline_leads(id) ON DELETE CASCADE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  note TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.lead_notes ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_lead_notes_lead ON public.lead_notes(lead_id, created_at DESC);

CREATE POLICY "Admins full access notes" ON public.lead_notes
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'platform_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Sales view notes accessible" ON public.lead_notes
  FOR SELECT TO authenticated
  USING (
    has_role(auth.uid(), 'sales'::app_role)
    AND EXISTS (
      SELECT 1 FROM public.pipeline_leads pl
      WHERE pl.id = lead_notes.lead_id
        AND is_sales_with_access(auth.uid(), pl.status, pl.assigned_to)
    )
  );

CREATE POLICY "Sales create notes accessible" ON public.lead_notes
  FOR INSERT TO authenticated
  WITH CHECK (
    has_role(auth.uid(), 'sales'::app_role)
    AND created_by = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.pipeline_leads pl
      WHERE pl.id = lead_notes.lead_id
        AND is_sales_with_access(auth.uid(), pl.status, pl.assigned_to)
    )
  );

CREATE POLICY "Sales update own notes" ON public.lead_notes
  FOR UPDATE TO authenticated
  USING (has_role(auth.uid(), 'sales'::app_role) AND created_by = auth.uid());

CREATE POLICY "Sales delete own notes" ON public.lead_notes
  FOR DELETE TO authenticated
  USING (has_role(auth.uid(), 'sales'::app_role) AND created_by = auth.uid());

CREATE TRIGGER update_lead_notes_updated_at
  BEFORE UPDATE ON public.lead_notes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 4. call_block_sessions
CREATE TABLE public.call_block_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  scheduled_date DATE NOT NULL DEFAULT CURRENT_DATE,
  lead_ids UUID[] NOT NULL DEFAULT '{}',
  prep_notes JSONB NOT NULL DEFAULT '{}'::jsonb,
  call_results JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'prep' CHECK (status IN ('prep','active','completed')),
  current_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.call_block_sessions ENABLE ROW LEVEL SECURITY;
CREATE INDEX idx_cbs_user ON public.call_block_sessions(created_by, status);

CREATE POLICY "Admins full access sessions" ON public.call_block_sessions
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'platform_admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'platform_admin'::app_role));

CREATE POLICY "Sales own sessions select" ON public.call_block_sessions
  FOR SELECT TO authenticated
  USING (created_by = auth.uid() AND has_role(auth.uid(), 'sales'::app_role));

CREATE POLICY "Sales own sessions insert" ON public.call_block_sessions
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid() AND has_role(auth.uid(), 'sales'::app_role));

CREATE POLICY "Sales own sessions update" ON public.call_block_sessions
  FOR UPDATE TO authenticated
  USING (created_by = auth.uid() AND has_role(auth.uid(), 'sales'::app_role));

CREATE POLICY "Sales own sessions delete" ON public.call_block_sessions
  FOR DELETE TO authenticated
  USING (created_by = auth.uid() AND has_role(auth.uid(), 'sales'::app_role));

CREATE TRIGGER update_call_block_sessions_updated_at
  BEFORE UPDATE ON public.call_block_sessions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();