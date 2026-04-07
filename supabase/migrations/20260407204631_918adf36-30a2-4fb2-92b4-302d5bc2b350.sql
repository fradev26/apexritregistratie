CREATE POLICY "Platform admins can insert chat messages"
ON public.chat_messages
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'platform_admin'::app_role));