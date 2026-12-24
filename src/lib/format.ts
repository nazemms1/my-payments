// تنسيقات العرض: أرقام لاتينية داخل نص عربي، وتواريخ بالتسمية الشامية.
// الأسماء ثابتة هنا ولا تأتي من لغة المتصفح (التي تكتب «ديسمبر»)، لتطابق تطبيق الموبايل حرفياً.
import { formatMoney, monthKeyOf } from './finance';

export { formatMoney } from './finance';

const MONTH_NAMES = [
  'كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران',
  'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول',
] as const;

/** بترتيب getDay: الأحد أولاً */
const WEEKDAY_NAMES = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'] as const;

/** اسم الشهر من رقمه 1..12 */
export function monthNameOf(month: number): string {
  return MONTH_NAMES[month - 1];
}

/** "2026-12" ← "كانون الأول 2026" */
export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return `${monthNameOf(m)} ${y}`;
}

/** تسمية قصيرة لمحور الرسوم: "2026-12" ← "12/26" */
export function axisMonth(key: string): string {
  const [y, m] = key.split('-');
  return `${Number(m)}/${y.slice(2)}`;
}

/** تاريخ بيومه، مثل «الأربعاء 23 كانون الأول» */
export function fullDayLabel(date: Date): string {
  return `${WEEKDAY_NAMES[date.getDay()]} ${shortDate(date)}`;
}

/** تاريخ قصير، مثل «5 كانون الأول» */
export function shortDate(date: Date): string {
  return `${date.getDate()} ${monthNameOf(date.getMonth() + 1)}`;
}

/** عنوان مجموعة العمليات اليومية: اليوم، أمس، أو التاريخ */
export function dayLabel(date: Date, today: Date = new Date()): string {
  const diff = Math.round((startOfDay(today) - startOfDay(date)) / 86_400_000);
  if (diff === 0) return 'اليوم';
  if (diff === 1) return 'أمس';
  return fullDayLabel(date);
}

/** عرض المبلغ التقريبي بوحدة em (بخط الواجهة العريض)، ليُحسب منه أكبر خط يتسع في مكانه */
export function moneyWidthEm(value: number, currency = '', signed = false): number {
  const text = `${signed && value > 0 ? '+' : ''}${formatMoney(value)}`;
  const amount = [...text].reduce((sum, char) => sum + (/[\d+-]/.test(char) ? 0.62 : 0.32), 0);
  // اسم العملة يُعرض بنسبة 0.72 من حجم الرقم، وقبله فراغ صغير
  return currency ? amount + 0.25 + currency.length * 0.5 * 0.72 : amount;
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
