// إشعارات المتصفح للتذكير اليومي
import { REMINDER_BODY, REMINDER_TEST_BODY, REMINDER_TITLE } from '../lib/reminder';
import type { ReminderNotifier } from './controller';
import { createDailyScheduler } from './scheduler';

async function show(body: string): Promise<void> {
  const options: NotificationOptions = {
    body,
    icon: '/icons/icon-192.png',
    // الوسم نفسه يجعل الإشعار واحداً وإن كان التطبيق مفتوحاً في أكثر من تبويب
    tag: 'daily-reminder',
    lang: 'ar',
    dir: 'rtl',
  };
  // أندرويد يقبل الإشعار من الوكيل المخزّن فقط، وعلى الحاسوب بلا وكيل يكفي الإشعار المباشر
  const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
  if (registration) await registration.showNotification(REMINDER_TITLE, options);
  else new Notification(REMINDER_TITLE, options);
}

/** showInApp: بديل داخل الصفحة حين لا يكون الإشعار مسموحاً، فلا يضيع التذكير على من يستخدم التطبيق الآن */
export function createBrowserNotifier(showInApp: (message: string) => void): ReminderNotifier {
  const supported = 'Notification' in window;
  const allowed = () => supported && Notification.permission === 'granted';

  const scheduler = createDailyScheduler(() => {
    if (allowed()) show(REMINDER_BODY).catch(() => showInApp(REMINDER_BODY));
    else showInApp(REMINDER_BODY);
  });

  return {
    supported,
    allowed,
    requestPermission: async () => supported && (await Notification.requestPermission()) === 'granted',
    apply: scheduler.apply,
    showNow: () => show(REMINDER_TEST_BODY),
    stop: scheduler.stop,
  };
}
