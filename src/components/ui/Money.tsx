import { formatMoney } from '../../lib/format';
import { cx } from '../../lib/cx';

/** مبلغ بالأرقام اللاتينية، ويليه رمز العملة بخط أصغر */
export function Money({
  value,
  currency,
  className,
  signed = false,
}: {
  value: number;
  currency?: string;
  className?: string;
  /** إظهار الإشارة للقيم الموجبة والسالبة */
  signed?: boolean;
}) {
  const sign = signed && value > 0 ? '+' : '';
  return (
    <span className={cx('num whitespace-nowrap', className)} dir="ltr">
      {sign}
      {formatMoney(value)}
      {currency ? <small className="ms-1 text-[0.72em] font-medium text-muted">{currency}</small> : null}
    </span>
  );
}
