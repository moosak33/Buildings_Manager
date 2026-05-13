-- Create storage bucket for company logos
INSERT INTO storage.buckets (id, name, public) VALUES ('company-assets', 'company-assets', true);

-- Allow authenticated users to read company assets
CREATE POLICY "Authenticated users can view company assets"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'company-assets');

-- Only admins can upload company assets
CREATE POLICY "Admins can upload company assets"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'company-assets' AND public.has_role(auth.uid(), 'admin'));

-- Only admins can update company assets
CREATE POLICY "Admins can update company assets"
ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'company-assets' AND public.has_role(auth.uid(), 'admin'));

-- Only admins can delete company assets
CREATE POLICY "Admins can delete company assets"
ON storage.objects
FOR DELETE
TO authenticated
USING (bucket_id = 'company-assets' AND public.has_role(auth.uid(), 'admin'));