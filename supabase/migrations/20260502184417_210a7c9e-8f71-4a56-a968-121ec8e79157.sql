-- Restrict payments SELECT to admins and accountants only
DROP POLICY IF EXISTS "Team members can view payments" ON public.payments;

CREATE POLICY "Admins and accountants can view payments"
ON public.payments
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'accountant'::app_role));