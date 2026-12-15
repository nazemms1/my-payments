import { cx } from '../../lib/cx';

export type Tone = 'ok' | 'warn' | 'danger' | 'over' | 'brand' | 'neutral';

const BAR: Record<Tone, string> = {
  ok: 'bg-brand-400',
  warn: 'bg-savings',
  danger: 'bg-borrowed',
  over: 'bg-over',
  brand: 'bg-brand-300',
  neutral: 'bg-subtle',
};

const TEXT: Record<Tone, string> = {
  ok: 'text-brand-300',
  warn: 'text-savings',
  danger: 'text-borrowed',
  over: 'text-over',
  brand: 'text-brand-300',
  neutral: 'text-muted',
};

export function toneText(tone: Tone): string {
  return TEXT[tone];
}

/** شريط تقدم، والقيمة تُقص عند 100 وتبقى النسبة الفعلية في الوصف */
export function ProgressBar({ value, tone = 'brand', label, className }: { value: number; tone?: Tone; label?: string; className?: string }) {
  const width = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(Math.max(0, value))}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cx('h-2.5 w-full overflow-hidden rounded-full bg-black/35', className)}
    >
      <div
        className={cx('h-full rounded-full transition-[width] duration-500 ease-out', BAR[tone])}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}
