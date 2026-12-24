import type { Alert, AlertLevel } from '../../lib/finance';
import { cx } from '../../lib/cx';

const LEVELS: Record<AlertLevel, string> = {
  danger: 'border-over/30 bg-over/10',
  warn: 'border-savings/30 bg-savings/10',
  info: 'border-lent/30 bg-lent/10',
  ok: 'border-brand-400/30 bg-brand-400/10',
};

/** تنبيه مالي بلون خطورته */
export function AlertTile({ alert }: { alert: Alert }) {
  return (
    <div className={cx('rounded-2xl border p-3.5', LEVELS[alert.level])}>
      <p className="font-bold leading-snug">{alert.title}</p>
      <p className="mt-0.5 text-[0.82rem] leading-relaxed text-ink-2">{alert.text}</p>
    </div>
  );
}
