import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';

/** غلاف حقل: تسمية واضحة فوق الحقل، ونص مساعد اختياري تحته، أو رسالة خطأ تحل محله */
export function Field({
  label,
  htmlFor,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: ReactNode;
  error?: string | null;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cx('grid min-w-0 content-start gap-1.5', className)}>
      <label htmlFor={htmlFor} className="px-0.5 text-[0.82rem] font-semibold text-ink-2">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="px-0.5 text-xs font-medium text-rose-300">
          {error}
        </p>
      ) : hint ? (
        <p className="px-0.5 text-xs leading-relaxed text-subtle">{hint}</p>
      ) : null}
    </div>
  );
}
