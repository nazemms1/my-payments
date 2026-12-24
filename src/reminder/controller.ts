// يربط تفضيل التذكير بالحساب: يحمّله من الجهاز ثم من Firebase، ويجدول الإشعار، ويحفظ كل تغيير.
// يقابل ReminderController في تطبيق الموبايل، وبلا React ولا Firebase كي يُختبر وحده.
import { DEFAULT_REMINDER, reminderFromMap, type ReminderSettings, type ReminderTime } from '../lib/reminder';

export interface ReminderNotifier {
  readonly supported: boolean;
  /** هل يسمح المتصفح بالإشعارات الآن؟ */
  allowed: () => boolean;
  /** يطلب الإذن. لا يُستدعى إلا بضغطة من المستخدم، وإلا رفضه المتصفح */
  requestPermission: () => Promise<boolean>;
  apply: (settings: ReminderSettings) => void;
  showNow: () => Promise<void>;
  stop: () => void;
}

export interface ReminderCloud {
  load: () => Promise<Record<string, unknown> | null>;
  save: (settings: ReminderSettings) => Promise<void>;
}

export interface ReminderState {
  settings: ReminderSettings;
  loading: boolean;
  permissionGranted: boolean;
  /** تعذّرت مزامنة Firebase، والتذكير يعمل على هذا الجهاز مع ذلك */
  cloudSyncFailed: boolean;
}

interface Deps {
  uid: string;
  cloud: ReminderCloud;
  notifier: ReminderNotifier;
  storage: Pick<Storage, 'getItem' | 'setItem'>;
}

export class ReminderController {
  private state: ReminderState;
  private readonly listeners = new Set<() => void>();
  private readonly storageKey: string;
  private disposed = false;

  constructor(private readonly deps: Deps) {
    this.storageKey = `reminder_${deps.uid}`;
    this.state = {
      settings: DEFAULT_REMINDER,
      loading: true,
      permissionGranted: deps.notifier.allowed(),
      cloudSyncFailed: false,
    };
  }

  get supported(): boolean {
    return this.deps.notifier.supported;
  }

  readonly getState = (): ReminderState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  async load(): Promise<void> {
    this.disposed = false;
    let settings = this.readLocal();
    let cloudSyncFailed = false;
    try {
      const saved = await this.deps.cloud.load();
      if (saved) {
        settings = reminderFromMap(saved, settings);
        this.writeLocal(settings);
      } else {
        // أول مرة لهذا الحساب: ننشئ المستند كي يجده تطبيق الموبايل
        await this.deps.cloud.save(settings);
      }
    } catch {
      cloudSyncFailed = true;
    }
    // خرج المستخدم من حسابه أثناء التحميل: لا نجدول له شيئاً
    if (this.disposed) return;
    this.set({ settings, cloudSyncFailed, loading: false });
    this.deps.notifier.apply(settings);
  }

  async setEnabled(enabled: boolean): Promise<void> {
    if (enabled) await this.askPermission();
    await this.update({ ...this.state.settings, enabled });
  }

  async setTime({ hour, minute }: ReminderTime): Promise<void> {
    await this.update({ ...this.state.settings, hour, minute });
  }

  /** يطلب الإذن بعد ضغطة المستخدم، ويعيد هل مُنح */
  async askPermission(): Promise<boolean> {
    const permissionGranted = this.deps.notifier.allowed() || (await this.deps.notifier.requestPermission());
    this.set({ permissionGranted });
    return permissionGranted;
  }

  /** إشعار فوري للتجربة. يعيد false إن لم يُمنح الإذن */
  async sendTest(): Promise<boolean> {
    if (!(await this.askPermission())) return false;
    await this.deps.notifier.showNow();
    return true;
  }

  dispose(): void {
    this.disposed = true;
    this.deps.notifier.stop();
    this.listeners.clear();
  }

  private async update(settings: ReminderSettings): Promise<void> {
    this.set({ settings });
    this.writeLocal(settings);
    this.deps.notifier.apply(settings);
    let cloudSyncFailed = false;
    try {
      await this.deps.cloud.save(settings);
    } catch {
      cloudSyncFailed = true;
    }
    this.set({ cloudSyncFailed });
  }

  private set(patch: Partial<ReminderState>): void {
    this.state = { ...this.state, ...patch };
    for (const listener of this.listeners) listener();
  }

  private readLocal(): ReminderSettings {
    try {
      const data: unknown = JSON.parse(this.deps.storage.getItem(this.storageKey) ?? 'null');
      return data && typeof data === 'object' ? reminderFromMap(data as Record<string, unknown>) : DEFAULT_REMINDER;
    } catch {
      return DEFAULT_REMINDER;
    }
  }

  private writeLocal(settings: ReminderSettings): void {
    try {
      this.deps.storage.setItem(this.storageKey, JSON.stringify(settings));
    } catch {
      // التخزين معطّل أو ممتلئ: يبقى التفضيل في Firebase
    }
  }
}
