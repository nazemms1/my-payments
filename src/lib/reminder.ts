// تفضيل التذكير اليومي بتسجيل المستحقات. المستند نفسه الذي يقرأه تطبيق الموبايل ويكتبه:
// users/{uid}/settings/reminder بالحقول enabled و hour و minute.

export interface ReminderTime {
  hour: number;
  minute: number;
}

export interface ReminderSettings extends ReminderTime {
  enabled: boolean;
}

/** الافتراضي: مفعّل، الثامنة مساءً */
export const DEFAULT_REMINDER: ReminderSettings = { enabled: true, hour: 20, minute: 0 };

export const REMINDER_TITLE = 'وقت تسجيل مستحقاتك اليومية';
export const REMINDER_BODY = 'سجّل دخلك ومصاريفك لهذا اليوم قبل أن تنساها، وتبقى أرقامك دقيقة.';
export const REMINDER_TEST_BODY = 'هكذا سيظهر التذكير اليومي في موعده.';

/** يقرأ التفضيل من مستند أو تخزين محلي: الحقل الفاسد يعود إلى البديل، والرقم الخارج عن حده يُقصّ */
export function reminderFromMap(data: Record<string, unknown>, fallback: ReminderSettings = DEFAULT_REMINDER): ReminderSettings {
  const clamp = (value: unknown, max: number, otherwise: number) =>
    typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(0, Math.trunc(value))) : otherwise;
  return {
    enabled: typeof data.enabled === 'boolean' ? data.enabled : fallback.enabled,
    hour: clamp(data.hour, 23, fallback.hour),
    minute: clamp(data.minute, 59, fallback.minute),
  };
}

/** أقرب موعد قادم بالتوقيت المحلي: اليوم إن لم يحن بعد، وإلا غداً */
export function nextReminderAt({ hour, minute }: ReminderTime, now: Date): Date {
  const at = (dayOffset: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, hour, minute);
  const today = at(0);
  return today.getTime() > now.getTime() ? today : at(1);
}

const pad = (n: number) => String(n).padStart(2, '0');

/** عرض الوقت بنظام 12 ساعة، مثل «8:00 م» */
export function formatReminderTime({ hour, minute }: ReminderTime): string {
  return `${hour % 12 || 12}:${pad(minute)} ${hour >= 12 ? 'م' : 'ص'}`;
}

/** قيمة حقل الوقت HH:MM */
export function toTimeInput({ hour, minute }: ReminderTime): string {
  return `${pad(hour)}:${pad(minute)}`;
}

/** من قيمة حقل الوقت إلى الساعة والدقيقة، أو null إن كانت فارغة أو غير صالحة */
export function parseTimeInput(value: string): ReminderTime | null {
  const match = /^(\d{2}):(\d{2})/.exec(value);
  if (!match) return null;
  const time = { hour: Number(match[1]), minute: Number(match[2]) };
  return time.hour <= 23 && time.minute <= 59 ? time : null;
}
