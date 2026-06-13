
-- Return ALL roles for the current user (supports dual-role: manager + driver)
CREATE OR REPLACE FUNCTION public.get_current_user_auth_info()
 RETURNS TABLE(user_role app_role, user_company_id uuid, user_driver_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  -- Roles from user_roles (manager/admin/sales/driver)
  SELECT
    ur.role::app_role AS user_role,
    ur.company_id AS user_company_id,
    d.id AS user_driver_id
  FROM auth.users u
  INNER JOIN public.user_roles ur ON ur.user_id = u.id
  LEFT JOIN public.drivers d ON d.user_id = u.id
  WHERE u.id = auth.uid()

  UNION

  -- Implicit driver role: linked driver row but no explicit user_roles entry
  SELECT
    'driver'::app_role,
    d.company_id,
    d.id
  FROM auth.users u
  INNER JOIN public.drivers d ON d.user_id = u.id
  WHERE u.id = auth.uid()
    AND NOT EXISTS (
      SELECT 1 FROM public.user_roles ur2
      WHERE ur2.user_id = u.id AND ur2.role = 'driver'
    );
$function$;
