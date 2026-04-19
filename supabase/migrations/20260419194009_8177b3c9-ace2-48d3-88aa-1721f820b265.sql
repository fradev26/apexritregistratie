-- Allow platform admins to delete rides (currently no DELETE policy exists, blocking company cleanup)
CREATE POLICY "Platform admins can delete rides"
ON public.rides
FOR DELETE
TO public
USING (has_role(auth.uid(), 'platform_admin'::app_role));