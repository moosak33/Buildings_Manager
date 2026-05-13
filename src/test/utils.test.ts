import { describe, it, expect } from 'vitest';

// --- Utility helpers (standalone, no external deps) ---

/** تقريب رقم إلى خانات عشرية معينة */
function roundDecimal(value: number, decimals: number = 2): number {
  const factor = Math.pow(10, decimals);
  return Math.round(value * factor) / factor;
}

/** حساب مجموع قائمة أرقام */
function sumAmounts(amounts: number[]): number {
  return amounts.reduce((acc, val) => acc + val, 0);
}

/** التحقق من صحة رقم الهوية (8 أرقام على الأقل) */
function isValidIdNumber(id: string): boolean {
  return /^\d{8,}$/.test(id.trim());
}

/** التحقق من أن تاريخ البداية قبل تاريخ النهاية */
function isValidDateRange(startDate: string, endDate: string): boolean {
  return new Date(startDate) < new Date(endDate);
}

/** حساب عدد أشهر العقد */
function calculateContractMonths(startDate: string, endDate: string): number {
  const start = new Date(startDate);
  const end = new Date(endDate);
  return (
    (end.getFullYear() - start.getFullYear()) * 12 +
    (end.getMonth() - start.getMonth())
  );
}

/** حساب إجمالي قيمة العقد */
function calculateContractTotal(monthlyRent: number, months: number): number {
  return roundDecimal(monthlyRent * months);
}

// --- Tests ---

describe('roundDecimal', () => {
  it('يجب أن يقرب الأرقام العشرية بشكل صحيح', () => {
    expect(roundDecimal(1234.565)).toBe(1234.57);
    expect(roundDecimal(100.0)).toBe(100);
    expect(roundDecimal(0.1 + 0.2)).toBe(0.3);
  });

  it('يجب أن يدعم عدد الخانات العشرية المحددة', () => {
    expect(roundDecimal(1.23456, 3)).toBe(1.235);
    expect(roundDecimal(1.23456, 0)).toBe(1);
  });
});

describe('sumAmounts', () => {
  it('يجب أن يحسب مجموع قائمة أرقام', () => {
    expect(sumAmounts([1000, 2000, 3000])).toBe(6000);
    expect(sumAmounts([500.5, 499.5])).toBe(1000);
  });

  it('يجب أن يُرجع صفراً للقائمة الفارغة', () => {
    expect(sumAmounts([])).toBe(0);
  });

  it('يجب أن يعمل مع الأرقام السالبة', () => {
    expect(sumAmounts([1000, -200, 300])).toBe(1100);
  });
});

describe('isValidIdNumber', () => {
  it('يجب أن يقبل أرقام هوية صحيحة', () => {
    expect(isValidIdNumber('12345678')).toBe(true);
    expect(isValidIdNumber('1234567890')).toBe(true);
  });

  it('يجب أن يرفض أرقام هوية غير صحيحة', () => {
    expect(isValidIdNumber('1234567')).toBe(false); // أقل من 8 أرقام
    expect(isValidIdNumber('ABCD1234')).toBe(false); // يحتوي على حروف
    expect(isValidIdNumber('')).toBe(false);
  });
});

describe('isValidDateRange', () => {
  it('يجب أن يقبل نطاق تاريخ صحيح', () => {
    expect(isValidDateRange('2025-01-01', '2026-01-01')).toBe(true);
    expect(isValidDateRange('2025-06-01', '2025-12-31')).toBe(true);
  });

  it('يجب أن يرفض نطاق تاريخ غير صحيح', () => {
    expect(isValidDateRange('2026-01-01', '2025-01-01')).toBe(false);
    expect(isValidDateRange('2025-01-01', '2025-01-01')).toBe(false); // نفس التاريخ
  });
});

describe('calculateContractMonths', () => {
  it('يجب أن يحسب عدد أشهر العقد بشكل صحيح', () => {
    expect(calculateContractMonths('2025-01-01', '2026-01-01')).toBe(12);
    expect(calculateContractMonths('2025-01-01', '2025-07-01')).toBe(6);
    expect(calculateContractMonths('2025-01-01', '2027-01-01')).toBe(24);
  });
});

describe('calculateContractTotal', () => {
  it('يجب أن يحسب إجمالي قيمة العقد بشكل صحيح', () => {
    expect(calculateContractTotal(1000, 12)).toBe(12000);
    expect(calculateContractTotal(1500.5, 6)).toBe(9003);
    expect(calculateContractTotal(0, 12)).toBe(0);
  });
});
