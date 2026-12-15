import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';
import type { Tone } from './ProgressBar';

const TONES: Record<Tone, string> = {
  ok: 'bg-brand-400/15 text-brand-200 ring-brand-400/30',
  warn: 'bg-savings/15 text-savings ring-savings/30',
  danger: 'bg-borrowed/15 text-borrowed ring-borrowed/30',
  over: 'bg-over/15 text-rose-300 ring-over/30',
  brand: 'bg-brand-300/15 text-brand-200 ring-brand-300/30',
  neutral: 'bg-white/8 text-muted ring-white/15',
};

export function StatusPill({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={cx('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1', TONES[tone])}>
      {children}
    </span>
  );
}
