-- Drop the existing overly permissive policy for tenants SELECT
DROP POLICY IF EXISTS "Team members can view tenants" ON public.tenants;

-- Create a more restrictive policy - only admins and accountants can view tenant PII
CREATE POLICY "Admins and accountants can view tenants"
ON public.tenants
FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'admin'::app_role) OR 
  has_role(auth.uid(), 'accountant'::app_role)
);