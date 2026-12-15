import { useSyncExternalStore } from 'react';

/** الحدث الذي يطلقه المتصفح حين يمكن تثبيت التطبيق (Chrome وEdge وAndroid) */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: BeforeInstallPromptEvent | null = null;
let installedNow = false;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

// يُلتقط الحدث عند تحميل التطبيق لا عند عرض شاشة معينة، لأن المتصفح قد يطلقه قبل أن تُعرض شاشة الإعدادات
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installedNow = true;
    emit();
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function isStandalone(): boolean {
  if (window.matchMedia('(display-mode: standalone)').matches) return true;
  return (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

const getDeferred = (): BeforeInstallPromptEvent | null => deferred;
const getInstalled = (): boolean => installedNow || isStandalone();
const noDeferred = (): null => null;
const notInstalled = (): boolean => false;

/** تثبيت التطبيق على الشاشة الرئيسية، مع دعم خاص لـ iOS الذي لا يطلق الحدث */
export function useInstallPrompt() {
  const pending = useSyncExternalStore(subscribe, getDeferred, noDeferred);
  const installed = useSyncExternalStore(subscribe, getInstalled, notInstalled);
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);

  async function install(): Promise<void> {
    const prompt = deferred;
    if (!prompt) return;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === 'accepted') installedNow = true;
    deferred = null;
    emit();
  }

  return { installed, canInstall: pending !== null, install, isIos };
}
