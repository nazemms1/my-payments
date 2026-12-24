import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';
import type { Tone } from './ProgressBar';

const TONES: Record<Tone, string> = {
  ok: 'border-brand-400/40 bg-brand-400/16 text-brand-400',
  warn: 'border-savings/40 bg-savings/16 text-savings',
  danger: 'border-borrowed/40 bg-borrowed/16 text-borrowed',
  over: 'border-over/40 bg-over/16 text-rose-300',
  brand: 'border-brand-300/40 bg-brand-300/16 text-brand-300',
  neutral: 'border-subtle/40 bg-subtle/16 text-muted',
};

/** فوق البطاقة الخضراء تحتاج الكبسولة خلفية داكنة ونصاً أفتح كي تُقرأ */
const HERO_TONES: Record<Tone, string> = {
  ok: 'border-brand-200/50 bg-black/25 text-brand-100',
  warn: 'border-savings/60 bg-black/30 text-amber-200',
  danger: 'border-borrowed/60 bg-black/30 text-orange-200',
  over: 'border-rose-300/60 bg-black/30 text-rose-200',
  brand: 'border-brand-200/50 bg-black/25 text-brand-100',
  neutral: 'border-white/30 bg-black/25 text-white',
};

export function StatusPill({ tone = 'neutral', onHero = false, children }: { tone?: Tone; onHero?: boolean; children: ReactNode }) {
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center rounded-full border px-3 py-1 text-xs font-bold leading-normal',
        (onHero ? HERO_TONES : TONES)[tone],
      )}
    >
      {children}
    </span>
  );
}
