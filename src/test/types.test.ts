import { describe, it, expect } from 'vitest';
import {
  UNIT_STATUS_LABELS,
  UNIT_TYPE_LABELS,
  PAYMENT_STATUS_LABELS,
  ALERT_TYPE_LABELS,
  CASE_STATUS_LABELS,
  ROLE_LABELS,
  type UnitStatus,
  type UnitType,
  type PaymentStatus,
  type AlertType,
  type CaseStatus,
  type AppRole,
} from '@/types';

describe('UNIT_STATUS_LABELS', () => {
  it('يجب أن يحتوي على تسميات عربية لجميع حالات الوحدة', () => {
    const statuses: UnitStatus[] = ['vacant', 'rented', 'maintenance'];
    statuses.forEach((status) => {
      expect(UNIT_STATUS_LABELS[status]).toBeDefined();
      expect(typeof UNIT_STATUS_LABELS[status]).toBe('string');
      expect(UNIT_STATUS_LABELS[status].length).toBeGreaterThan(0);
    });
  });

  it('يجب أن تكون التسمية الصحيحة لكل حالة', () => {
    expect(UNIT_STATUS_LABELS.vacant).toBe('شاغرة');
    expect(UNIT_STATUS_LABELS.rented).toBe('مؤجرة');
    expect(UNIT_STATUS_LABELS.maintenance).toBe('تحت الصيانة');
  });
});

describe('UNIT_TYPE_LABELS', () => {
  it('يجب أن يحتوي على تسميات عربية لجميع أنواع الوحدة', () => {
    const types: UnitType[] = ['apartment', 'shop', 'office', 'warehouse'];
    types.forEach((type) => {
      expect(UNIT_TYPE_LABELS[type]).toBeDefined();
      expect(UNIT_TYPE_LABELS[type].length).toBeGreaterThan(0);
    });
  });

  it('يجب أن تكون التسمية الصحيحة لكل نوع', () => {
    expect(UNIT_TYPE_LABELS.apartment).toBe('شقة');
    expect(UNIT_TYPE_LABELS.shop).toBe('محل');
    expect(UNIT_TYPE_LABELS.office).toBe('مكتب');
    expect(UNIT_TYPE_LABELS.warehouse).toBe('مستودع');
  });
});

describe('PAYMENT_STATUS_LABELS', () => {
  it('يجب أن يحتوي على تسميات لجميع حالات الدفع', () => {
    const statuses: PaymentStatus[] = ['paid', 'pending', 'overdue'];
    statuses.forEach((status) => {
      expect(PAYMENT_STATUS_LABELS[status]).toBeDefined();
    });
  });

  it('يجب أن تكون التسميات صحيحة', () => {
    expect(PAYMENT_STATUS_LABELS.paid).toBe('مدفوع');
    expect(PAYMENT_STATUS_LABELS.pending).toBe('قيد الانتظار');
    expect(PAYMENT_STATUS_LABELS.overdue).toBe('متأخر');
  });
});

describe('ALERT_TYPE_LABELS', () => {
  it('يجب أن يحتوي على تسميات لجميع أنواع التنبيهات', () => {
    const alertTypes: AlertType[] = [
      'contract_expiring',
      'payment_overdue',
      'maintenance_required',
      'contract_expired',
    ];
    alertTypes.forEach((type) => {
      expect(ALERT_TYPE_LABELS[type]).toBeDefined();
      expect(ALERT_TYPE_LABELS[type].length).toBeGreaterThan(0);
    });
  });
});

describe('CASE_STATUS_LABELS', () => {
  it('يجب أن يحتوي على تسميات لجميع حالات القضايا', () => {
    const statuses: CaseStatus[] = ['open', 'in_progress', 'closed', 'won', 'lost'];
    statuses.forEach((status) => {
      expect(CASE_STATUS_LABELS[status]).toBeDefined();
    });
  });

  it('يجب أن تكون التسميات صحيحة', () => {
    expect(CASE_STATUS_LABELS.open).toBe('مفتوحة');
    expect(CASE_STATUS_LABELS.in_progress).toBe('جارية');
    expect(CASE_STATUS_LABELS.closed).toBe('مغلقة');
    expect(CASE_STATUS_LABELS.won).toBe('مكسوبة');
    expect(CASE_STATUS_LABELS.lost).toBe('خاسرة');
  });
});

describe('ROLE_LABELS', () => {
  it('يجب أن يحتوي على تسميات لجميع الأدوار', () => {
    const roles: AppRole[] = ['admin', 'accountant', 'employee'];
    roles.forEach((role) => {
      expect(ROLE_LABELS[role]).toBeDefined();
    });
  });

  it('يجب أن تكون التسميات صحيحة', () => {
    expect(ROLE_LABELS.admin).toBe('مدير النظام');
    expect(ROLE_LABELS.accountant).toBe('محاسب');
    expect(ROLE_LABELS.employee).toBe('موظف');
  });
});
