export type UnitStatus = 'vacant' | 'rented' | 'maintenance';
export type UnitType = 'apartment' | 'shop' | 'office' | 'warehouse';
export type PaymentStatus = 'paid' | 'pending' | 'overdue';
export type AlertType = 'contract_expiring' | 'payment_overdue' | 'maintenance_required' | 'contract_expired';
export type CaseStatus = 'open' | 'in_progress' | 'closed' | 'won' | 'lost';
export type AppRole = 'admin' | 'accountant' | 'employee';

export interface Building {
  id: string;
  name: string;
  address?: string;
  city?: string;
  total_units: number;
  description?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface Unit {
  id: string;
  building_id: string;
  unit_number: string;
  unit_type: UnitType;
  area?: number;
  floor?: number;
  status: UnitStatus;
  monthly_rent?: number;
  description?: string;
  created_at: string;
  updated_at: string;
  building?: Building;
}

export interface Tenant {
  id: string;
  full_name: string;
  id_number: string;
  phone: string;
  email?: string;
  emergency_contact?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface Contract {
  id: string;
  unit_id: string;
  tenant_id: string;
  start_date: string;
  end_date: string;
  monthly_rent: number;
  deposit_amount: number;
  payment_day: number;
  is_active: boolean;
  activity?: string;
  notes?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
  unit?: Unit;
  tenant?: Tenant;
}

export interface Payment {
  id: string;
  contract_id: string;
  amount: number;
  payment_date: string;
  due_date: string;
  status: PaymentStatus;
  payment_method?: string;
  receipt_number?: string;
  notes?: string;
  for_month: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
  contract?: Contract;
}

export interface Alert {
  id: string;
  alert_type: AlertType;
  title: string;
  message?: string;
  related_contract_id?: string;
  related_unit_id?: string;
  related_payment_id?: string;
  is_read: boolean;
  is_dismissed: boolean;
  created_at: string;
}

export interface Document {
  id: string;
  name: string;
  file_path: string;
  file_type?: string;
  file_size?: number;
  contract_id?: string;
  tenant_id?: string;
  building_id?: string;
  unit_id?: string;
  payment_id?: string;
  uploaded_by?: string;
  created_at: string;
}

export interface CourtCase {
  id: string;
  defendant_name: string;
  unit_id?: string;
  building_id?: string;
  id_number?: string;
  execution_file_number?: string;
  claimed_rent_amount: number;
  claimed_maintenance_amount: number;
  legal_action?: string;
  status: CaseStatus;
  notes?: string;
  case_date?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
  unit?: Unit;
  building?: Building;
}

export interface Profile {
  id: string;
  user_id: string;
  full_name: string;
  phone?: string;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
}

export interface UserRole {
  id: string;
  user_id: string;
  role: AppRole;
  created_at: string;
}

export const UNIT_STATUS_LABELS: Record<UnitStatus, string> = {
  vacant: 'شاغرة',
  rented: 'مؤجرة',
  maintenance: 'تحت الصيانة',
};

export const UNIT_TYPE_LABELS: Record<UnitType, string> = {
  apartment: 'شقة',
  shop: 'محل',
  office: 'مكتب',
  warehouse: 'مستودع',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  paid: 'مدفوع',
  pending: 'قيد الانتظار',
  overdue: 'متأخر',
};

export const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  contract_expiring: 'عقد على وشك الانتهاء',
  payment_overdue: 'دفعة متأخرة',
  maintenance_required: 'صيانة مطلوبة',
  contract_expired: 'عقد منتهي',
};

export const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  open: 'مفتوحة',
  in_progress: 'جارية',
  closed: 'مغلقة',
  won: 'مكسوبة',
  lost: 'خاسرة',
};

export const ROLE_LABELS: Record<AppRole, string> = {
  admin: 'مدير النظام',
  accountant: 'محاسب',
  employee: 'موظف',
};
