import type { ReactNode } from 'react';
import { cx } from '../../lib/cx';
import { FitMoney } from './Money';

/** رقم فرعي داخل بطاقة: تسمية فوق مبلغ، على خلفية أغمق. القيمة null تظهر شرطة */
export function StatBox({
  label,
  value,
  currency,
  tone,
  size = '0.94rem',
  note,
}: {
  label: string;
  value: number | null;
  currency?: string;
  tone?: string;
  size?: string;
  note?: ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-[14px] bg-black/20 p-2.5 sm:p-3">
      <p className="text-xs leading-snug text-subtle">{label}</p>
      <p className={cx('mt-1 font-bold leading-snug', tone)}>
        {value === null ? '—' : <FitMoney value={value} currency={currency} size={size} />}
      </p>
      {note ? <p className="mt-0.5 text-xs text-subtle">{note}</p> : null}
    </div>
  );
}
