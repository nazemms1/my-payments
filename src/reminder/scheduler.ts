// جدولة يومية داخل الصفحة: تعمل ما دام التطبيق مفتوحاً (في الواجهة أو الخلفية).
// المتصفح لا يسمح بإشعار مجدول والتطبيق مغلق إلا بخادم يرسله، وذاك دور تطبيق الموبايل.
import { nextReminderAt, type ReminderSettings } from '../lib/reminder';

/** بعد هذا التأخر يصبح التذكير قديماً، كأن ينام الجهاز ليلاً ويستيقظ صباحاً */
const LATE_LIMIT_MS = 60 * 60 * 1000;

export interface DailyScheduler {
  /** يستبدل الموعد السابق، أو يلغيه إن كان التذكير معطّلاً */
  apply: (settings: ReminderSettings) => void;
  stop: () => void;
}

export function createDailyScheduler(fire: () => void): DailyScheduler {
  let timer: ReturnType<typeof setTimeout> | null = null;

  const stop = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  const schedule = (settings: ReminderSettings, from: Date) => {
    const next = nextReminderAt(settings, from).getTime();
    timer = setTimeout(() => {
      const now = Date.now();
      if (now - next <= LATE_LIMIT_MS) fire();
      // المؤقت قد ينطلق قبل موعده بأجزاء من الثانية، فنحسب التالي من الموعد نفسه كي لا يتكرر
      schedule(settings, new Date(Math.max(now, next)));
    }, next - Date.now());
  };

  return {
    apply: (settings) => {
      stop();
      if (settings.enabled) schedule(settings, new Date());
    },
    stop,
  };
}
