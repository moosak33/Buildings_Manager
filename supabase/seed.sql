-- =============================================
-- بيانات تجريبية لنظام إدارة المباني
-- =============================================

-- المتغير: معرف المستخدم الأدمن
DO $$
DECLARE
  admin_uid UUID := '4bbbdf38-8497-4e49-b7a2-0e99a1f92e0a';

  -- معرفات المباني
  b1 UUID := gen_random_uuid();
  b2 UUID := gen_random_uuid();
  b3 UUID := gen_random_uuid();
  b4 UUID := gen_random_uuid();

  -- معرفات الوحدات
  u1 UUID := gen_random_uuid(); u2 UUID := gen_random_uuid(); u3 UUID := gen_random_uuid();
  u4 UUID := gen_random_uuid(); u5 UUID := gen_random_uuid(); u6 UUID := gen_random_uuid();
  u7 UUID := gen_random_uuid(); u8 UUID := gen_random_uuid(); u9 UUID := gen_random_uuid();
  u10 UUID := gen_random_uuid(); u11 UUID := gen_random_uuid(); u12 UUID := gen_random_uuid();
  u13 UUID := gen_random_uuid(); u14 UUID := gen_random_uuid(); u15 UUID := gen_random_uuid();
  u16 UUID := gen_random_uuid();

  -- معرفات المستأجرين
  t1 UUID := gen_random_uuid(); t2 UUID := gen_random_uuid(); t3 UUID := gen_random_uuid();
  t4 UUID := gen_random_uuid(); t5 UUID := gen_random_uuid(); t6 UUID := gen_random_uuid();
  t7 UUID := gen_random_uuid(); t8 UUID := gen_random_uuid(); t9 UUID := gen_random_uuid();
  t10 UUID := gen_random_uuid();

  -- معرفات العقود
  c1 UUID := gen_random_uuid(); c2 UUID := gen_random_uuid(); c3 UUID := gen_random_uuid();
  c4 UUID := gen_random_uuid(); c5 UUID := gen_random_uuid(); c6 UUID := gen_random_uuid();
  c7 UUID := gen_random_uuid(); c8 UUID := gen_random_uuid();

  -- معرفات الدفعات
  p1 UUID := gen_random_uuid(); p2 UUID := gen_random_uuid(); p3 UUID := gen_random_uuid();
  p4 UUID := gen_random_uuid(); p5 UUID := gen_random_uuid(); p6 UUID := gen_random_uuid();
  p7 UUID := gen_random_uuid(); p8 UUID := gen_random_uuid(); p9 UUID := gen_random_uuid();
  p10 UUID := gen_random_uuid(); p11 UUID := gen_random_uuid(); p12 UUID := gen_random_uuid();
  p13 UUID := gen_random_uuid(); p14 UUID := gen_random_uuid(); p15 UUID := gen_random_uuid();
  p16 UUID := gen_random_uuid(); p17 UUID := gen_random_uuid(); p18 UUID := gen_random_uuid();
  p19 UUID := gen_random_uuid(); p20 UUID := gen_random_uuid();

BEGIN

-- =============================================
-- 1. المباني
-- =============================================
INSERT INTO public.buildings (id, name, address, city, total_units, description, created_by) VALUES
  (b1, 'برج النخيل', 'شارع الملك فهد، حي العليا', 'الرياض', 0, 'برج سكني فاخر مكون من 10 طوابق يحتوي على شقق عائلية ومفروشة', admin_uid),
  (b2, 'مجمع الياسمين التجاري', 'طريق الأمير سلطان، حي الروضة', 'جدة', 0, 'مجمع تجاري يضم محلات ومكاتب في موقع استراتيجي', admin_uid),
  (b3, 'عمارة الصفا السكنية', 'شارع الأمير محمد، حي الصفا', 'الدمام', 0, 'عمارة سكنية عائلية هادئة بالقرب من الخدمات', admin_uid),
  (b4, 'مبنى الأندلس', 'شارع التحلية، حي السلامة', 'جدة', 0, 'مبنى متعدد الاستخدامات يجمع بين السكني والتجاري', admin_uid);

-- =============================================
-- 2. الوحدات
-- =============================================
-- برج النخيل (6 وحدات)
INSERT INTO public.units (id, building_id, unit_number, unit_type, area, floor, status, monthly_rent, description) VALUES
  (u1, b1, '101', 'apartment', 120.00, 1, 'rented', 3500.00, 'شقة عائلية غرفتين وصالة'),
  (u2, b1, '102', 'apartment', 150.00, 1, 'rented', 4200.00, 'شقة عائلية 3 غرف وصالة'),
  (u3, b1, '201', 'apartment', 120.00, 2, 'vacant', 3700.00, 'شقة عائلية غرفتين وصالة - إطلالة حديقة'),
  (u4, b1, '202', 'apartment', 180.00, 2, 'rented', 5000.00, 'شقة فاخرة 3 غرف وصالة كبيرة'),
  (u5, b1, '301', 'apartment', 90.00, 3, 'maintenance', 2800.00, 'شقة استوديو - تحت الصيانة'),
  (u6, b1, '302', 'apartment', 200.00, 3, 'rented', 5500.00, 'شقة بنتهاوس مع تراس');

-- مجمع الياسمين التجاري (4 وحدات)
INSERT INTO public.units (id, building_id, unit_number, unit_type, area, floor, status, monthly_rent, description) VALUES
  (u7, b2, 'M-01', 'shop', 60.00, 0, 'rented', 8000.00, 'محل تجاري على الشارع الرئيسي'),
  (u8, b2, 'M-02', 'shop', 45.00, 0, 'rented', 6500.00, 'محل تجاري بواجهة زجاجية'),
  (u9, b2, 'OF-01', 'office', 80.00, 1, 'vacant', 4500.00, 'مكتب مجهز بالكامل'),
  (u10, b2, 'OF-02', 'office', 100.00, 1, 'rented', 5500.00, 'مكتب واسع مع قاعة اجتماعات');

-- عمارة الصفا (4 وحدات)
INSERT INTO public.units (id, building_id, unit_number, unit_type, area, floor, status, monthly_rent, description) VALUES
  (u11, b3, 'A1', 'apartment', 110.00, 1, 'rented', 2500.00, 'شقة غرفتين - مدخل مستقل'),
  (u12, b3, 'A2', 'apartment', 130.00, 1, 'rented', 3000.00, 'شقة 3 غرف - مدخل مستقل'),
  (u13, b3, 'B1', 'apartment', 110.00, 2, 'vacant', 2600.00, 'شقة غرفتين - الدور الثاني'),
  (u14, b3, 'B2', 'apartment', 130.00, 2, 'rented', 3100.00, 'شقة 3 غرف - الدور الثاني');

-- مبنى الأندلس (2 وحدات)
INSERT INTO public.units (id, building_id, unit_number, unit_type, area, floor, status, monthly_rent, description) VALUES
  (u15, b4, 'W-01', 'warehouse', 250.00, 0, 'rented', 7000.00, 'مستودع كبير بباب شحن'),
  (u16, b4, 'S-01', 'shop', 70.00, 0, 'vacant', 9000.00, 'محل زاوية على شارعين');

-- =============================================
-- 3. المستأجرين
-- =============================================
INSERT INTO public.tenants (id, full_name, id_number, phone, email, emergency_contact, notes) VALUES
  (t1, 'أحمد بن محمد العتيبي', '1085674321', '0551234567', 'ahmed.otaibi@email.com', '0559876543', 'مستأجر منتظم في السداد'),
  (t2, 'خالد بن عبدالله الغامدي', '1092345678', '0562345678', 'khalid.ghamdi@email.com', '0568765432', NULL),
  (t3, 'فهد بن سعود الدوسري', '1078901234', '0573456789', 'fahad.dosari@email.com', '0577654321', 'يفضل التواصل عبر الواتساب'),
  (t4, 'مؤسسة الفجر للتجارة', '7001234567', '0584567890', 'info@alfajr.com.sa', '0586543210', 'مؤسسة تجارية - سجل تجاري ساري'),
  (t5, 'شركة البيان للاستشارات', '7009876543', '0595678901', 'info@albayan.com.sa', '0595432109', 'شركة استشارات هندسية'),
  (t6, 'سعد بن إبراهيم القحطاني', '1065432109', '0506789012', 'saad.qahtani@email.com', '0504321098', NULL),
  (t7, 'عبدالرحمن بن يوسف الشهري', '1054321098', '0517890123', 'abdulrahman.shahri@email.com', '0513210987', 'لديه عقد سابق منتهي'),
  (t8, 'ناصر بن علي المالكي', '1043210987', '0528901234', 'nasser.malki@email.com', '0522109876', NULL),
  (t9, 'مؤسسة النور للمقاولات', '7008765432', '0539012345', 'info@alnoor-cont.com.sa', '0531098765', 'مقاولات عامة وتشطيبات'),
  (t10, 'ياسر بن حسن الحربي', '1032109876', '0540123456', 'yaser.harbi@email.com', '0540987654', 'مستأجر جديد');

-- =============================================
-- 4. العقود
-- =============================================
INSERT INTO public.contracts (id, unit_id, tenant_id, start_date, end_date, monthly_rent, deposit_amount, payment_day, is_active, activity, notes, created_by) VALUES
  -- عقود نشطة
  (c1, u1, t1, '2025-06-01', '2026-05-31', 3500.00, 3500.00, 1, true, 'سكني', 'عقد سنوي - تجديد تلقائي', admin_uid),
  (c2, u2, t2, '2025-09-01', '2026-08-31', 4200.00, 4200.00, 1, true, 'سكني', NULL, admin_uid),
  (c3, u4, t3, '2025-03-01', '2026-02-28', 5000.00, 5000.00, 5, true, 'سكني', 'شقة فاخرة مع موقف سيارة', admin_uid),
  (c4, u7, t4, '2025-01-01', '2026-12-31', 8000.00, 16000.00, 1, true, 'تجاري', 'عقد سنتين - محل تجاري', admin_uid),
  (c5, u8, t9, '2025-07-01', '2026-06-30', 6500.00, 6500.00, 10, true, 'تجاري', NULL, admin_uid),
  (c6, u10, t5, '2025-04-01', '2026-03-31', 5500.00, 11000.00, 1, true, 'مكتبي', 'مكتب استشارات هندسية', admin_uid),
  (c7, u11, t6, '2025-08-01', '2026-07-31', 2500.00, 2500.00, 15, true, 'سكني', NULL, admin_uid),
  -- عقد منتهي
  (c8, u12, t7, '2024-06-01', '2025-05-31', 2800.00, 2800.00, 1, false, 'سكني', 'عقد منتهي - لم يتم التجديد', admin_uid);

-- تحديث حالة الوحدات المرتبطة بعقود نشطة (بعض الوحدات أصبحت مؤجرة)
-- (تم التعيين مسبقاً في INSERT أعلاه)

-- =============================================
-- 5. الدفعات
-- =============================================
-- دفعات أحمد العتيبي (عقد c1)
INSERT INTO public.payments (id, contract_id, amount, payment_date, due_date, status, payment_method, receipt_number, notes, for_month, created_by) VALUES
  (p1, c1, 3500.00, '2025-06-01', '2025-06-01', 'paid', 'bank_transfer', '000001', NULL, '2025-06-01', admin_uid),
  (p2, c1, 3500.00, '2025-07-02', '2025-07-01', 'paid', 'bank_transfer', '000002', NULL, '2025-07-01', admin_uid),
  (p3, c1, 3500.00, '2025-08-01', '2025-08-01', 'paid', 'cash', '000003', NULL, '2025-08-01', admin_uid),
  (p4, c1, 3500.00, '2025-09-01', '2025-09-01', 'paid', 'bank_transfer', '000004', NULL, '2025-09-01', admin_uid),
  (p5, c1, 3500.00, '2025-10-03', '2025-10-01', 'paid', 'bank_transfer', '000005', 'تم السداد متأخراً يومين', '2025-10-01', admin_uid),

-- دفعات خالد الغامدي (عقد c2)
  (p6, c2, 4200.00, '2025-09-01', '2025-09-01', 'paid', 'bank_transfer', '000006', NULL, '2025-09-01', admin_uid),
  (p7, c2, 4200.00, '2025-10-01', '2025-10-01', 'paid', 'cheque', '000007', 'شيك رقم 45678', '2025-10-01', admin_uid),

-- دفعات فهد الدوسري (عقد c3)
  (p8, c3, 5000.00, '2025-03-05', '2025-03-05', 'paid', 'cash', '000008', NULL, '2025-03-01', admin_uid),
  (p9, c3, 5000.00, '2025-04-05', '2025-04-05', 'paid', 'bank_transfer', '000009', NULL, '2025-04-01', admin_uid),
  (p10, c3, 5000.00, '2025-05-05', '2025-05-05', 'paid', 'bank_transfer', '000010', NULL, '2025-05-01', admin_uid),

-- دفعات مؤسسة الفجر (عقد c4)
  (p11, c4, 8000.00, '2025-01-01', '2025-01-01', 'paid', 'bank_transfer', '000011', NULL, '2025-01-01', admin_uid),
  (p12, c4, 8000.00, '2025-02-01', '2025-02-01', 'paid', 'bank_transfer', '000012', NULL, '2025-02-01', admin_uid),
  (p13, c4, 8000.00, '2025-03-01', '2025-03-01', 'paid', 'cheque', '000013', NULL, '2025-03-01', admin_uid),
  (p14, c4, 8000.00, '2025-04-01', '2025-04-01', 'paid', 'bank_transfer', '000014', NULL, '2025-04-01', admin_uid),

-- دفعات شركة البيان (عقد c6)
  (p15, c6, 5500.00, '2025-04-01', '2025-04-01', 'paid', 'bank_transfer', '000015', NULL, '2025-04-01', admin_uid),
  (p16, c6, 5500.00, '2025-05-01', '2025-05-01', 'paid', 'bank_transfer', '000016', NULL, '2025-05-01', admin_uid),

-- دفعات معلقة ومتأخرة
  (p17, c1, 3500.00, '2025-11-01', '2025-11-01', 'pending', NULL, '000017', NULL, '2025-11-01', admin_uid),
  (p18, c5, 6500.00, '2025-10-10', '2025-10-10', 'overdue', NULL, '000018', 'لم يتم السداد - تم التواصل مع المستأجر', '2025-10-01', admin_uid),
  (p19, c7, 2500.00, '2025-10-15', '2025-10-15', 'overdue', NULL, '000019', 'متأخر عن السداد', '2025-10-01', admin_uid),
  (p20, c2, 4200.00, '2025-11-01', '2025-11-01', 'pending', NULL, '000020', NULL, '2025-11-01', admin_uid);

-- =============================================
-- 6. التنبيهات
-- =============================================
INSERT INTO public.alerts (alert_type, title, message, related_contract_id, related_unit_id, related_payment_id, is_read, is_dismissed) VALUES
  ('payment_overdue', 'دفعة متأخرة - مؤسسة النور', 'الدفعة الشهرية لمحل M-02 متأخرة منذ 10 أيام', c5, u8, p18, false, false),
  ('payment_overdue', 'دفعة متأخرة - سعد القحطاني', 'الدفعة الشهرية للوحدة A1 متأخرة', c7, u11, p19, false, false),
  ('contract_expiring', 'عقد ينتهي قريباً - فهد الدوسري', 'عقد الوحدة 202 في برج النخيل ينتهي في 2026-02-28', c3, u4, NULL, false, false),
  ('maintenance_required', 'صيانة مطلوبة - وحدة 301', 'الوحدة 301 في برج النخيل تحتاج صيانة للتكييف والسباكة', NULL, u5, NULL, true, false),
  ('contract_expired', 'عقد منتهي - عبدالرحمن الشهري', 'عقد الوحدة A2 في عمارة الصفا انتهى في 2025-05-31', c8, u12, NULL, true, true);

-- =============================================
-- 7. القضايا
-- =============================================
INSERT INTO public.court_cases (defendant_name, unit_id, building_id, id_number, execution_file_number, claimed_rent_amount, claimed_maintenance_amount, legal_action, status, notes, case_date, created_by) VALUES
  ('عبدالرحمن بن يوسف الشهري', u12, b3, '1054321098', 'EX-2025-4567', 8400.00, 1200.00, 'مطالبة بإيجارات متأخرة 3 أشهر ومصاريف صيانة', 'in_progress', 'تم تقديم الدعوى بتاريخ 2025-08-15، الجلسة القادمة 2025-12-01', '2025-08-15', admin_uid),
  ('محمد بن فيصل العنزي', NULL, b1, '1098765432', NULL, 15000.00, 3000.00, 'مطالبة بإيجارات متأخرة وتعويض أضرار', 'open', 'مستأجر سابق غادر بدون سداد المستحقات', '2025-09-20', admin_uid),
  ('مؤسسة الإعمار للمقاولات', NULL, b2, '7005554321', 'EX-2024-8901', 24000.00, 5000.00, 'مطالبة بسداد إيجارات متراكمة', 'won', 'صدر حكم لصالحنا - جاري التنفيذ', '2024-11-10', admin_uid);

-- =============================================
-- 8. إعدادات النظام
-- =============================================
INSERT INTO public.system_settings (setting_key, setting_value) VALUES
  ('currency', 'SAR'),
  ('date_format', 'dd/MM/yyyy'),
  ('company_name', 'شركة النخيل لإدارة العقارات'),
  ('company_phone', '0112345678'),
  ('company_email', 'info@nakheel-re.com.sa')
ON CONFLICT (setting_key) DO UPDATE SET setting_value = EXCLUDED.setting_value;

END $$;
