// تنسيقات العرض: أرقام لاتينية داخل نص عربي، وتواريخ بالعربية
import { monthKeyOf } from './finance';

export { formatMoney } from './finance';

const LOCALE = 'ar-u-nu-latn';
const monthFmt = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' });
const dayFmt = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' });
const fullDayFmt = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });

/** "2026-12" → "كانون الأول 2026" */
export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return monthFmt.format(new Date(y, m - 1, 1));
}

/** عنوان مجموعة العمليات اليومية: اليوم، أمس، أو التاريخ */
export function dayLabel(date: Date, today: Date = new Date()): string {
  const diff = Math.round((startOfDay(today) - startOfDay(date)) / 86_400_000);
  if (diff === 0) return 'اليوم';
  if (diff === 1) return 'أمس';
  return fullDayFmt.format(date);
}

export function shortDate(date: Date): string {
  return dayFmt.format(date);
}

/** تاريخ بصيغة حقل الإدخال YYYY-MM-DD حسب التوقيت المحلي */
export function toInputDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** تحويل قيمة حقل التاريخ إلى Date عند منتصف النهار لتفادي انزياح المنطقة الزمنية */
export function fromInputDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

/** أول يوم في شهر مفتاحه YYYY-MM */
export function firstDayOf(key: string): Date {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1, 12);
}

/** تاريخ افتراضي للعمليات الجديدة: اليوم إن كان الشهر المعروض هو الحالي، وإلا أول الشهر المعروض */
export function defaultDateFor(month: string, today: Date = new Date()): Date {
  return monthKeyOf(today) === month ? today : firstDayOf(month);
}

export function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}
