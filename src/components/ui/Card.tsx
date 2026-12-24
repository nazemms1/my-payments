import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cx('card p-[18px] lg:p-5', className)}>{children}</section>;
}

export function CardHead({ title, hint, action }: { title: string; hint?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-3.5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[1.03rem] font-bold text-ink">{title}</h2>
        {hint ? <p className="mt-0.5 text-[0.78rem] leading-relaxed text-muted">{hint}</p> : null}
      </div>
      {action}
    </header>
  );
}
