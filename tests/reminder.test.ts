// التذكير اليومي: الحالات نفسها في reminder_test.dart و reminder_controller_test.dart بتطبيق الموبايل
import { afterEach, beforeEach, test, vi } from 'vitest';
import assert from 'node:assert/strict';
import {
  DEFAULT_REMINDER,
  formatReminderTime,
  nextReminderAt,
  parseTimeInput,
  reminderFromMap,
  toTimeInput,
  type ReminderSettings,
} from '../src/lib/reminder';
import { ReminderController, type ReminderNotifier } from '../src/reminder/controller';
import { createDailyScheduler } from '../src/reminder/scheduler';

// ---------- التفضيلات ----------

test('الافتراضي: مفعّل الساعة الثامنة مساءً', () => {
  assert.deepEqual(DEFAULT_REMINDER, { enabled: true, hour: 20, minute: 0 });
});

test('القراءة من Firebase تحترم الحقول الصالحة وتقصّ الفاسدة', () => {
  assert.deepEqual(reminderFromMap({ enabled: false, hour: 7, minute: 30 }), { enabled: false, hour: 7, minute: 30 });
  assert.deepEqual(reminderFromMap({ enabled: 'نعم', hour: 99, minute: -5 }), { enabled: true, hour: 23, minute: 0 });
  assert.deepEqual(reminderFromMap({ hour: 9 }, { enabled: true, hour: 20, minute: 15 }), {
    enabled: true,
    hour: 9,
    minute: 15,
  });
  assert.deepEqual(reminderFromMap({ hour: Number.NaN, minute: '5' }), DEFAULT_REMINDER);
});

test('عرض الوقت بنظام 12 ساعة بالعربية', () => {
  assert.equal(formatReminderTime({ hour: 20, minute: 0 }), '8:00 م');
  assert.equal(formatReminderTime({ hour: 0, minute: 5 }), '12:05 ص');
  assert.equal(formatReminderTime({ hour: 12, minute: 0 }), '12:00 م');
  assert.equal(formatReminderTime({ hour: 9, minute: 30 }), '9:30 ص');
});

test('حقل الوقت: من الإعداد إلى HH:MM وبالعكس، والقيمة الفارغة مرفوضة', () => {
  assert.equal(toTimeInput({ hour: 7, minute: 5 }), '07:05');
  assert.deepEqual(parseTimeInput('07:05'), { hour: 7, minute: 5 });
  assert.deepEqual(parseTimeInput('21:30:00'), { hour: 21, minute: 30 });
  assert.equal(parseTimeInput(''), null);
  assert.equal(parseTimeInput('25:00'), null);
});

// ---------- الموعد القادم ----------

const at20 = { hour: 20, minute: 0 };

test('الموعد القادم: اليوم إن لم يمضِ، وغداً إن مضى أو حان تماماً', () => {
  assert.deepEqual(nextReminderAt(at20, new Date(2026, 11, 17, 17, 30)), new Date(2026, 11, 17, 20, 0));
  assert.deepEqual(nextReminderAt(at20, new Date(2026, 11, 17, 21, 10)), new Date(2026, 11, 18, 20, 0));
  assert.deepEqual(nextReminderAt(at20, new Date(2026, 11, 17, 20, 0)), new Date(2026, 11, 18, 20, 0));
});

test('الموعد القادم: آخر يوم في السنة، ووقت مخصص بالدقائق', () => {
  assert.deepEqual(nextReminderAt(at20, new Date(2026, 11, 31, 22, 0)), new Date(2027, 0, 1, 20, 0));
  assert.deepEqual(nextReminderAt({ hour: 8, minute: 5 }, new Date(2026, 11, 17, 8, 0)), new Date(2026, 11, 17, 8, 5));
});

// ---------- الجدولة أثناء فتح التطبيق ----------

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

const HOUR = 60 * 60 * 1000;

test('الجدولة: ينطلق في موعده مرة واحدة كل يوم', () => {
  vi.setSystemTime(new Date(2026, 11, 17, 19, 0));
  let fired = 0;
  const scheduler = createDailyScheduler(() => fired++);
  scheduler.apply({ enabled: true, hour: 20, minute: 0 });

  vi.advanceTimersByTime(HOUR - 1000);
  assert.equal(fired, 0);
  vi.advanceTimersByTime(2000);
  assert.equal(fired, 1);
  vi.advanceTimersByTime(23 * HOUR);
  assert.equal(fired, 1);
  vi.advanceTimersByTime(HOUR);
  assert.equal(fired, 2);
});

test('الجدولة: الإيقاف يلغي الموعد، وتغيير الوقت يستبدل السابق', () => {
  vi.setSystemTime(new Date(2026, 11, 17, 19, 0));
  let fired = 0;
  const scheduler = createDailyScheduler(() => fired++);
  scheduler.apply({ enabled: true, hour: 20, minute: 0 });
  scheduler.apply({ enabled: true, hour: 21, minute: 0 });
  vi.advanceTimersByTime(HOUR + 1000);
  assert.equal(fired, 0);
  scheduler.apply({ enabled: false, hour: 21, minute: 0 });
  vi.advanceTimersByTime(48 * HOUR);
  assert.equal(fired, 0);
});

test('الجدولة: إن نام الجهاز وتأخر المؤقت ساعات فلا يظهر تذكير قديم', () => {
  vi.setSystemTime(new Date(2026, 11, 17, 19, 0));
  let fired = 0;
  const scheduler = createDailyScheduler(() => fired++);
  scheduler.apply({ enabled: true, hour: 20, minute: 0 });
  // المؤقت لم يتقدم أثناء النوم، والساعة قفزت إلى صباح اليوم التالي
  vi.setSystemTime(new Date(2026, 11, 18, 7, 0));
  vi.advanceTimersByTime(HOUR);
  assert.equal(fired, 0);
  // ويبقى موعد المساء التالي قائماً
  vi.advanceTimersByTime(12 * HOUR + 1000);
  assert.equal(fired, 1);
});

// ---------- المتحكم: الجهاز ثم Firebase ----------

class FakeNotifier implements ReminderNotifier {
  supported = true;
  applied: ReminderSettings[] = [];
  shown = 0;
  asked = 0;
  private granted: boolean;

  constructor(
    private readonly grant = true,
    alreadyGranted = false,
  ) {
    this.granted = alreadyGranted;
  }

  allowed() {
    return this.granted;
  }
  async requestPermission() {
    this.asked += 1;
    this.granted = this.grant;
    return this.grant;
  }
  apply(settings: ReminderSettings) {
    this.applied.push(settings);
  }
  async showNow() {
    this.shown += 1;
  }
  stop() {}
}

/** Firestore مصغّر: مستند التذكير لكل حساب، مع إمكان رفض القواعد للكتابة أو القراءة */
class FakeCloud {
  docs = new Map<string, Record<string, unknown>>();
  denied = false;

  forUser(uid: string) {
    return {
      load: async () => {
        if (this.denied) throw new Error('permission-denied');
        return this.docs.get(uid) ?? null;
      },
      save: async (settings: ReminderSettings) => {
        if (this.denied) throw new Error('permission-denied');
        this.docs.set(uid, { ...settings });
      },
    };
  }
}

function fakeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
  };
}

function setup(uid: string, cloud: FakeCloud, notifier: FakeNotifier, storage = fakeStorage()) {
  return new ReminderController({ uid, cloud: cloud.forUser(uid), notifier, storage });
}

test('أول تشغيل: مفعّل الثامنة مساءً، ويُجدول، ويُنشأ مستنده في Firebase', async () => {
  const cloud = new FakeCloud();
  const notifier = new FakeNotifier();
  const c = setup('fresh', cloud, notifier);
  assert.equal(c.getState().loading, true);
  await c.load();

  assert.equal(c.getState().loading, false);
  assert.deepEqual(c.getState().settings, DEFAULT_REMINDER);
  assert.deepEqual(notifier.applied.at(-1), DEFAULT_REMINDER);
  assert.deepEqual(cloud.docs.get('fresh'), { enabled: true, hour: 20, minute: 0 });
  assert.equal(c.getState().cloudSyncFailed, false);
});

test('التحميل لا يطلب إذن الإشعارات، فالمتصفح يشترط ضغطة من المستخدم', async () => {
  const notifier = new FakeNotifier();
  const c = setup('u1', new FakeCloud(), notifier);
  await c.load();
  assert.equal(notifier.asked, 0);
  assert.equal(c.getState().permissionGranted, false);
});

test('يقرأ التفضيل الذي حفظه تطبيق الموبايل للحساب نفسه', async () => {
  const cloud = new FakeCloud();
  cloud.docs.set('u1', { enabled: true, hour: 7, minute: 45, updatedAt: {} });
  const notifier = new FakeNotifier();
  const c = setup('u1', cloud, notifier);
  await c.load();
  assert.deepEqual(c.getState().settings, { enabled: true, hour: 7, minute: 45 });
  assert.equal(notifier.applied.at(-1)?.hour, 7);
});

test('تغيير الوقت يعيد الجدولة ويُحفظ على الجهاز وفي Firebase', async () => {
  const cloud = new FakeCloud();
  const storage = fakeStorage();
  const notifier = new FakeNotifier();
  const c = setup('u1', cloud, notifier, storage);
  await c.load();
  await c.setTime({ hour: 21, minute: 30 });

  const expected = { enabled: true, hour: 21, minute: 30 };
  assert.deepEqual(notifier.applied.at(-1), expected);
  assert.deepEqual(cloud.docs.get('u1'), expected);

  // جلسة تالية بلا إنترنت تقرأ ما حُفظ على الجهاز
  cloud.denied = true;
  const again = setup('u1', cloud, new FakeNotifier(), storage);
  await again.load();
  assert.deepEqual(again.getState().settings, expected);
  assert.equal(again.getState().cloudSyncFailed, true);
});

test('إيقاف التذكير يلغي الجدولة ويُحفظ، ولا يطلب إذناً', async () => {
  const cloud = new FakeCloud();
  const notifier = new FakeNotifier();
  const c = setup('u1', cloud, notifier);
  await c.load();
  await c.setEnabled(false);
  assert.equal(notifier.applied.at(-1)?.enabled, false);
  assert.equal(cloud.docs.get('u1')?.enabled, false);
  assert.equal(notifier.asked, 0);
});

test('التفعيل يطلب الإذن، ورفضه يظهر للمستخدم ولا يوقف التفضيل', async () => {
  const notifier = new FakeNotifier(false);
  const c = setup('u1', new FakeCloud(), notifier);
  await c.load();
  await c.setEnabled(true);
  assert.equal(notifier.asked, 1);
  assert.equal(c.getState().permissionGranted, false);
  assert.equal(c.getState().settings.enabled, true);
});

test('الإشعار التجريبي يُعرض فقط عند منح الإذن', async () => {
  const granted = new FakeNotifier();
  const c1 = setup('u1', new FakeCloud(), granted);
  await c1.load();
  assert.equal(await c1.sendTest(), true);
  assert.equal(granted.shown, 1);
  assert.equal(c1.getState().permissionGranted, true);

  const denied = new FakeNotifier(false);
  const c2 = setup('u2', new FakeCloud(), denied);
  await c2.load();
  assert.equal(await c2.sendTest(), false);
  assert.equal(denied.shown, 0);
});

test('رفض قواعد Firestore للكتابة يظهر، والتذكير يبقى يعمل على الجهاز', async () => {
  const cloud = new FakeCloud();
  const notifier = new FakeNotifier();
  const c = setup('u1', cloud, notifier);
  await c.load();
  cloud.denied = true;
  await c.setTime({ hour: 6, minute: 0 });
  assert.equal(c.getState().cloudSyncFailed, true);
  assert.equal(notifier.applied.at(-1)?.hour, 6);

  cloud.denied = false;
  await c.setTime({ hour: 6, minute: 10 });
  assert.equal(c.getState().cloudSyncFailed, false);
});

test('تفضيل كل حساب مستقل عن الآخر على الجهاز نفسه', async () => {
  const cloud = new FakeCloud();
  const storage = fakeStorage();
  const a = setup('a', cloud, new FakeNotifier(), storage);
  await a.load();
  await a.setTime({ hour: 6, minute: 0 });

  const b = setup('b', cloud, new FakeNotifier(), storage);
  await b.load();
  assert.equal(b.getState().settings.hour, 20);
});

test('الخروج من الحساب أثناء التحميل لا يترك موعداً مجدولاً', async () => {
  const notifier = new FakeNotifier();
  const c = setup('u1', new FakeCloud(), notifier);
  const pending = c.load();
  c.dispose();
  await pending;
  assert.equal(notifier.applied.length, 0);
});

test('المشتركون يُبلَّغون بكل تغيير، ولا شيء بعد إلغاء الاشتراك', async () => {
  const c = setup('u1', new FakeCloud(), new FakeNotifier());
  let calls = 0;
  const off = c.subscribe(() => calls++);
  await c.load();
  assert.ok(calls > 0);
  off();
  const before = calls;
  await c.setTime({ hour: 5, minute: 0 });
  assert.equal(calls, before);
});
