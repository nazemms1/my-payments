import { FitMoney } from '../../components/ui';
import { cx } from '../../lib/cx';
import { BASE_CURRENCY, compareValues, type CurrencyBreakdown } from '../../lib/finance';
import type { FinanceView } from '../../lib/view';

interface Kpi {
  label: string;
  pick: (group: CurrencyBreakdown) => number;
  /** هل الزيادة عن الشهر السابق أمر حسن؟ */
  goodWhenUp: boolean;
  tone: string;
}

const KPIS: readonly Kpi[] = [
  { label: 'الدخل', pick: (group) => group.income, goodWhenUp: true, tone: 'text-income' },
  { label: 'المصاريف', pick: (group) => group.expense, goodWhenUp: false, tone: 'text-expense' },
  { label: 'المدخرات', pick: (group) => group.saved, goodWhenUp: true, tone: 'text-savings' },
  { label: 'المتبقي', pick: (group) => group.remaining, goodWhenUp: true, tone: 'text-lent' },
];

/**
 * أربعة أرقام للشهر، وكل رقم يظهر لكل عملة على حدة مع مقارنته بالشهر السابق لتلك العملة،
 * فلا يُجمع الدولار مع الليرة في رقم واحد.
 */
export function KpiRow({ view }: { view: FinanceView }) {
  return (
    <section className="grid grid-cols-2 gap-2.5 md:grid-cols-4 lg:gap-3.5" aria-label="ملخص الشهر">
      {KPIS.map((kpi) => (
        <div key={kpi.label} className="card min-w-0 p-3.5 lg:p-[18px]">
          <p className="text-xs text-subtle">{kpi.label}</p>
          <div className="mt-1 grid gap-2.5">
            {view.breakdown.length === 0 ? (
              <p className={cx('font-bold', kpi.tone)}>
                <FitMoney value={0} currency={BASE_CURRENCY} size="1.15rem" />
              </p>
            ) : (
              view.breakdown.map((group) => {
                const previous = view.prevBreakdown.find((prev) => prev.currency === group.currency);
                const value = kpi.pick(group);
                return (
                  <div key={group.currency} className="min-w-0">
                    <p className={cx('font-bold', kpi.tone)}>
                      <FitMoney value={value} currency={group.currency} size="1.15rem" />
                    </p>
                    <Delta current={value} previous={previous ? kpi.pick(previous) : 0} goodWhenUp={kpi.goodWhenUp} />
                  </div>
                );
              })
            )}
          </div>
        </div>
      ))}
    </section>
  );
}

function Delta({ current, previous, goodWhenUp }: { current: number; previous: number; goodWhenUp: boolean }) {
  const { pct, diff } = compareValues(current, previous);
  if (pct === null) return <p className="text-xs leading-snug text-subtle">بلا مقارنة للشهر السابق</p>;
  const up = diff >= 0;
  return (
    <p className={cx('text-xs font-bold leading-snug', up === goodWhenUp ? 'text-brand-300' : 'text-rose-300')}>
      <span dir="ltr">
        {up ? '▲' : '▼'} {Math.abs(pct).toFixed(0)}%
      </span>{' '}
      عن الشهر السابق
    </p>
  );
}
