// مزوّد التذكير اليومي: متحكم واحد لكل جلسة، يعمل ما دام التطبيق مفتوحاً ويتوقف عند تسجيل الخروج
import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { useToast } from '../components/ui';
import { loadReminder, saveReminder } from '../data/repository';
import { createBrowserNotifier } from './browserNotifier';
import { ReminderController, type ReminderState } from './controller';

interface ReminderValue extends ReminderState {
  controller: ReminderController;
}

const ReminderContext = createContext<ReminderValue | null>(null);

export function ReminderProvider({ uid, children }: { uid: string; children: ReactNode }) {
  const toast = useToast();
  const controller = useMemo(
    () =>
      new ReminderController({
        uid,
        cloud: { load: () => loadReminder(uid), save: (settings) => saveReminder(uid, settings) },
        notifier: createBrowserNotifier((message) => toast(message)),
        storage: window.localStorage,
      }),
    [uid, toast],
  );

  useEffect(() => {
    void controller.load();
    return () => controller.dispose();
  }, [controller]);

  const state = useSyncExternalStore(controller.subscribe, controller.getState);
  const value = useMemo(() => ({ ...state, controller }), [state, controller]);

  return <ReminderContext.Provider value={value}>{children}</ReminderContext.Provider>;
}

export function useReminder(): ReminderValue {
  const value = useContext(ReminderContext);
  if (!value) throw new Error('useReminder يجب أن يُستخدم داخل ReminderProvider');
  return value;
}
