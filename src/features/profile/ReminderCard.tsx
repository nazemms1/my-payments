import { BellOff, BellRing, Clock, CloudOff, Info, Send } from 'lucide-react';
import { Button, Card, Notice, Switch, useToast } from '../../components/ui';
import { formatReminderTime, nextReminderAt, parseTimeInput, toTimeInput } from '../../lib/reminder';
import { useReminder } from '../../reminder/ReminderProvider';

/**
 * التذكير اليومي بتسجيل المستحقات: مفتاح تشغيل، ووقت قابل للتغيير، وإشعار تجريبي.
 * التفضيل نفسه يستخدمه تطبيق الموبايل، فتغييره هنا يغيّره هناك.
 */
export function ReminderCard() {
  const { settings, loading, permissionGranted, cloudSyncFailed, controller } = useReminder();
  const toast = useToast();
  const Bell = settings.enabled ? BellRing : BellOff;

  const denied = () => toast('المتصفح يمنع الإشعارات. اسمح بها من إعدادات الموقع أولاً.', 'error');
  const askPermission = async () => {
    if (!(await controller.askPermission())) denied();
  };
  const sendTest = async () => {
    try {
      if (!(await controller.sendTest())) denied();
    } catch {
      toast('تعذّر إظهار الإشعار في هذا المتصفح.', 'error');
    }
  };

  return (
    <Card>
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-savings/16 text-savings" aria-hidden="true">
          <Bell size={23} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">تذكير تسجيل المستحقات</h2>
          <p className="text-[0.78rem] leading-relaxed text-muted">إشعار يومي يذكّرك بتسجيل دخلك ومصاريفك</p>
        </div>
        <Switch
          label="تذكير تسجيل المستحقات"
          checked={settings.enabled}
          disabled={loading}
          onChange={(enabled) => void controller.setEnabled(enabled)}
        />
      </div>

      {settings.enabled ? (
        <div className="mt-3.5 grid gap-3">
          <label className="flex items-center gap-2.5 rounded-2xl border border-line bg-well py-2 pe-2 ps-3.5">
            <Clock size={21} className="shrink-0 text-ink-2" aria-hidden="true" />
            <span className="min-w-0 flex-1 text-[0.9rem]">وقت التذكير كل يوم</span>
            <input
              type="time"
              required
              value={toTimeInput(settings)}
              disabled={loading}
              onChange={(event) => {
                const time = parseTimeInput(event.target.value);
                if (time) void controller.setTime(time);
              }}
              className="h-10 rounded-full bg-brand-300/16 px-3.5 font-bold text-brand-200"
            />
          </label>

          <p className="px-0.5 text-[0.78rem] leading-relaxed text-subtle">
            التذكير القادم {nextLabel(settings)} الساعة {formatReminderTime(settings)}، ويظهر هنا ما دام الموقع مفتوحاً. تطبيق الموبايل
            يستخدم الموعد نفسه ويذكّرك وهو مغلق.
          </p>

          {!controller.supported ? (
            <Notice icon={Info} tone="info">
              هذا المتصفح لا يدعم الإشعارات، فيظهر التذكير رسالةً داخل الموقع.
            </Notice>
          ) : !permissionGranted ? (
            <Notice
              icon={BellOff}
              tone="warn"
              action={
                <Button variant="ghost" size="sm" className="shrink-0" onClick={() => void askPermission()}>
                  السماح
                </Button>
              }
            >
              لم تسمح لهذا الموقع بالإشعارات بعد، فيظهر التذكير رسالةً داخله.
            </Notice>
          ) : null}

          {cloudSyncFailed ? (
            <Notice icon={CloudOff} tone="neutral">
              تعذّرت مزامنة هذا التفضيل مع Firebase، لكن التذكير يعمل على هذا الجهاز.
            </Notice>
          ) : null}

          {controller.supported ? (
            <Button variant="ghost" size="sm" className="justify-self-start" onClick={() => void sendTest()}>
              <Send size={16} aria-hidden="true" />
              جرّب الإشعار الآن
            </Button>
          ) : null}
        </div>
      ) : null}
    </Card>
  );
}

function nextLabel(settings: { hour: number; minute: number }): string {
  const now = new Date();
  return nextReminderAt(settings, now).getDate() === now.getDate() ? 'اليوم' : 'غداً';
}
