import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cx } from '../../lib/cx';

const TONES = {
  info: { box: 'border-lent/30 bg-lent/10', icon: 'text-lent' },
  warn: { box: 'border-savings/30 bg-savings/10', icon: 'text-savings' },
  neutral: { box: 'border-subtle/30 bg-subtle/10', icon: 'text-subtle' },
} as const;

/** سطر تنبيه داخل بطاقة: أيقونة ونص، وإجراء اختياري في طرفه */
export function Notice({
  icon: Icon,
  tone,
  action,
  children,
}: {
  icon: LucideIcon;
  tone: keyof typeof TONES;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={cx('flex items-center gap-2.5 rounded-[14px] border px-3 py-2.5', TONES[tone].box)}>
      <Icon size={20} className={cx('shrink-0', TONES[tone].icon)} aria-hidden="true" />
      <p className="min-w-0 flex-1 text-[0.78rem] leading-relaxed text-ink-2">{children}</p>
      {action}
    </div>
  );
}
