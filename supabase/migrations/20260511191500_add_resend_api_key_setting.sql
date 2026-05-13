-- Add resend_api_key to email_settings
INSERT INTO public.email_settings (setting_key, setting_value, description) VALUES
('resend_api_key', '', 'مفتاح Resend API للإرسال الصامت للبريد الإلكتروني')
ON CONFLICT (setting_key) DO NOTHING;
