import { useState } from 'react';
import { Button } from '../../components/ui';
import { useInstallPrompt } from './useInstallPrompt';

const DISMISS_KEY = 'install-banner-dismissed';

/** شريط صغير يقترح تثبيت التطبيق، ويختفي بعد التثبيت أو الإغلاق */
export function InstallBanner() {
  const { installed, canInstall, install, isIos } = useInstallPrompt();
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISS_KEY) === '1');

  if (installed || dismissed || (!canInstall && !isIos)) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, '1');
    setDismissed(true);
  };

  return (
    <section className="glass flex flex-wrap items-center justify-between gap-3 p-4" aria-label="تثبيت التطبيق">
      <div className="min-w-0">
        <p className="font-semibold">ثبّت مصاريفي على جهازك</p>
        <p className="mt-0.5 text-sm text-subtle">
          {canInstall
            ? 'وصول أسرع وتجربة كاملة الشاشة.'
            : 'على iPhone: اضغط زر المشاركة ثم «إضافة إلى الشاشة الرئيسية».'}
        </p>
      </div>
      <div className="flex items-center gap-2">
        {canInstall ? (
          <Button size="sm" onClick={() => void install()}>
            تثبيت
          </Button>
        ) : null}
        <Button variant="ghost" size="sm" onClick={dismiss}>
          لاحقاً
        </Button>
      </div>
    </section>
  );
}
