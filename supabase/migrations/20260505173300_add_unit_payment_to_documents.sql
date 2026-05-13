-- إضافة عمود معرف الوحدة
ALTER TABLE documents 
ADD COLUMN IF NOT EXISTS unit_id UUID REFERENCES units(id) ON DELETE SET NULL;

-- إضافة عمود معرف الدفعة
ALTER TABLE documents 
ADD COLUMN IF NOT EXISTS payment_id UUID REFERENCES payments(id) ON DELETE SET NULL;

-- تحديث الذاكرة المؤقتة (Schema Cache) لـ Supabase للتعرف على الأعمدة الجديدة فوراً
NOTIFY pgrst, 'reload schema';
