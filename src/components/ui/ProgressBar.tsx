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

/** شريط تقدم، والقيمة تُقص عند 100 وتبقى النسبة الفعلية في الوصف */
export function ProgressBar({
  value,
  tone = 'brand',
  label,
  thin = false,
  className,
}: {
  value: number;
  tone?: Tone;
  label?: string;
  /** أنحف، للبنود داخل بطاقة لها شريطها الرئيسي */
  thin?: boolean;
  className?: string;
}) {
  const width = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(width)}
      aria-valuetext={`${Math.round(Math.max(0, value))}%`}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cx('w-full overflow-hidden rounded-full bg-white/9', thin ? 'h-1.5' : 'h-2', className)}
    >
      <div className={cx('fill-in h-full rounded-full', BAR[tone])} style={{ width: `${width}%` }} />
    </div>
  );
}
