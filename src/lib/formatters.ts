import { format as dateFnsFormat, parseISO, isValid } from "date-fns";
import { ar } from "date-fns/locale";

// ─────────────────────────────────────────────
// Currency labels (ISO → Arabic label)
// ─────────────────────────────────────────────
const CURRENCY_LABELS: Record<string, string> = {
  OMR: "ريال عماني",
  SAR: "ريال سعودي",
  AED: "درهم",
  KWD: "دينار كويتي",
  BHD: "دينار بحريني",
  QAR: "ريال قطري",
  USD: "دولار",
};

/**
 * تنسيق مبلغ مالي حسب العملة المحددة في الإعدادات
 * @example formatCurrency(1500, "OMR") → "1,500 ريال عماني"
 */
export function formatCurrency(amount: number, currency = "OMR"): string {
  const label = CURRENCY_LABELS[currency] ?? currency;
  const formatted = amount.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${label}`;
}

// ─────────────────────────────────────────────
// Date formatting
// ─────────────────────────────────────────────

/**
 * تنسيق تاريخ حسب الصيغة المحددة في الإعدادات
 * @example formatDate("2025-12-31", "dd/MM/yyyy") → "31/12/2025"
 */
export function formatDate(dateStr: string, dateFormat = "dd/MM/yyyy"): string {
  try {
    const date = parseISO(dateStr);
    if (!isValid(date)) return dateStr;
    return dateFnsFormat(date, dateFormat, { locale: ar });
  } catch {
    return dateStr;
  }
}

/**
 * تنسيق شهر وسنة من تاريخ
 * @example formatMonth("2025-12-01") → "ديسمبر 2025"
 */
export function formatMonth(dateStr: string): string {
  try {
    const date = parseISO(dateStr);
    if (!isValid(date)) return dateStr;
    return dateFnsFormat(date, "MMMM yyyy", { locale: ar });
  } catch {
    return dateStr;
  }
}
