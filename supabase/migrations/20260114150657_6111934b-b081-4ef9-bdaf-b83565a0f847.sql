-- Functie om de huidige gebruiker's auth info op te halen (bypast RLS)
CREATE OR REPLACE FUNCTION public.get_current_user_auth_info()
RETURNS TABLE (
  user_role app_role,
  user_company_id uuid,
  user_driver_id uuid
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    ur.role as user_role,
    COALESCE(ur.company_id, d.company_id) as user_company_id,
    d.id as user_driver_id
  FROM auth.users u
  LEFT JOIN public.user_roles ur ON ur.user_id = u.id
  LEFT JOIN public.drivers d ON d.user_id = u.id
  WHERE u.id = auth.uid()
  LIMIT 1
$$;