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
    <div className={cx('grid min-w-0 gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-sm font-medium text-ink-2">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-rose-300">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-subtle">{hint}</p>
      ) : null}
    </div>
  );
}

/** حالة الحقل عند وجود خطأ: إطار أحمر، تُضاف إلى صنف الحقل */
export function invalidClass(error?: string | null): string | undefined {
  return error ? 'border-over/70 ring-2 ring-over/20' : undefined;
}
