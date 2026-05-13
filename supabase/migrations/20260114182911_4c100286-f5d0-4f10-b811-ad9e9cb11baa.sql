-- Create table for email settings
CREATE TABLE public.email_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  setting_key TEXT NOT NULL UNIQUE,
  setting_value TEXT NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.email_settings ENABLE ROW LEVEL SECURITY;

-- Only admins can read email settings
CREATE POLICY "Admins can read email settings" 
ON public.email_settings 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);

-- Only admins can update email settings
CREATE POLICY "Admins can update email settings" 
ON public.email_settings 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);

-- Only admins can insert email settings
CREATE POLICY "Admins can insert email settings" 
ON public.email_settings 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);

-- Add trigger for updated_at
CREATE TRIGGER update_email_settings_updated_at
BEFORE UPDATE ON public.email_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default email settings
INSERT INTO public.email_settings (setting_key, setting_value, description) VALUES
('recipient_email', '', 'البريد الإلكتروني الافتراضي لاستقبال التنبيهات'),
('recipient_name', 'مدير النظام', 'اسم المستلم الافتراضي'),
('sender_name', 'نظام إدارة المباني', 'اسم المرسل في البريد الإلكتروني');