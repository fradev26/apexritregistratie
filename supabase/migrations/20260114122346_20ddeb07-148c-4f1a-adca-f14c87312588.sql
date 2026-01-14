-- Create pricing_plans table
CREATE TABLE public.pricing_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  min_vehicles INTEGER NOT NULL,
  max_vehicles INTEGER,
  price_per_vehicle DECIMAL(10,2) NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Insert tier pricing
INSERT INTO public.pricing_plans (name, min_vehicles, max_vehicles, price_per_vehicle) VALUES
  ('Starter', 1, 1, 69.95),
  ('Team', 2, 5, 59.95),
  ('Professional', 6, 10, 49.95),
  ('Enterprise', 11, NULL, 39.95);

-- Enable RLS
ALTER TABLE public.pricing_plans ENABLE ROW LEVEL SECURITY;

-- Anyone can view pricing plans (public info)
CREATE POLICY "Anyone can view pricing plans" ON public.pricing_plans
  FOR SELECT USING (true);

-- Only platform admins can modify pricing
CREATE POLICY "Platform admins can manage pricing plans" ON public.pricing_plans
  FOR ALL USING (has_role(auth.uid(), 'platform_admin'::app_role));

-- Add columns to companies table
ALTER TABLE public.companies 
ADD COLUMN selected_plan_id UUID REFERENCES public.pricing_plans(id),
ADD COLUMN estimated_vehicles INTEGER,
ADD COLUMN plan_selected_at TIMESTAMPTZ;