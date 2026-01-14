-- Update get_current_user_auth_info to detect driver role from drivers table
-- when user doesn't have an entry in user_roles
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
    -- If user_roles entry exists, use that role
    -- Otherwise, if user exists in drivers table, they are a 'driver'
    COALESCE(ur.role, CASE WHEN d.id IS NOT NULL THEN 'driver'::app_role ELSE NULL END) as user_role,
    COALESCE(ur.company_id, d.company_id) as user_company_id,
    d.id as user_driver_id
  FROM auth.users u
  LEFT JOIN public.user_roles ur ON ur.user_id = u.id
  LEFT JOIN public.drivers d ON d.user_id = u.id
  WHERE u.id = auth.uid()
  LIMIT 1
$$;