import { Link } from 'react-router-dom';
import { Card, CardHead, Money } from '../../components/ui';
import { useFinance } from '../../finance/FinanceProvider';
import { cx } from '../../lib/cx';
import { BASE_CURRENCY, USD, formatMoney, type CashLedger } from '../../lib/finance';
import type { FinanceView } from '../../lib/view';

/** اسم الشهر المختصر مع سنته، مثل «ديسمبر 2026» */
function shortMonth(key: string): string {
  const [year, month] = key.split('-').map(Number);
  const name = new Intl.DateTimeFormat('ar', { month: 'short' }).format(new Date(year, month - 1, 1));
  return `${name} ${year}`;
}

/**
 * متابعة الأشهر: رصيد الليرة بنهاية آخر ستة أشهر، مع فرق كل شهر عن سابقه.
 * الضغط على أي شهر يفتحه، فيظهر كشفه كاملاً.
 */
export function MonthStrip({ view }: { view: FinanceView }) {
  const { setMonth } = useFinance();
  const primary = view.history.find((item) => item.currency === BASE_CURRENCY);
  if (!primary) return null;
  const usd = view.history.find((item) => item.currency === USD);

  const start = primary.months.length - 6;
  const items = primary.months.slice(start).map((ledger, index) => ({
    ledger,
    previous: primary.months[start + index - 1] ?? null,
    usd: usd?.months.find((u) => u.key === ledger.key) ?? null,
  }));

  return (
    <Card>
      <CardHead
        title="متابعة الأشهر"
        hint="رصيد كل شهر بنهايته، ويبدأ الشهر التالي بمتبقيه"
        action={
          <Link to="/stats" className="text-sm font-semibold text-brand-200 hover:text-brand-100">
            التفاصيل
          </Link>
        }
      />

      <ol className="-mx-1 flex snap-x gap-2.5 overflow-x-auto px-1 pb-1" aria-label="آخر ستة أشهر">
        {items.map(({ ledger, previous, usd: usdLedger }) => (
          <li key={ledger.key} className="snap-start">
            <MonthChip
              ledger={ledger}
              delta={previous ? ledger.closing - previous.closing : null}
              usd={usdLedger}
              selected={ledger.key === view.month}
              onSelect={() => setMonth(ledger.key)}
            />
          </li>
        ))}
      </ol>
    </Card>
  );
}

function MonthChip({
  ledger,
  delta,
  usd,
  selected,
  onSelect,
}: {
  ledger: CashLedger;
  delta: number | null;
  usd: CashLedger | null;
  selected: boolean;
  onSelect: () => void;
}) {
  const showUsd = usd !== null && (usd.opening !== 0 || usd.closing !== 0);

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? 'date' : undefined}
      className={cx(
        'grid min-w-[9.5rem] gap-1.5 rounded-2xl border p-3.5 text-start transition-colors',
        selected ? 'border-brand-300/50 bg-brand-300/12' : 'border-white/10 bg-black/15 hover:bg-white/5',
      )}
    >
      <span className="text-xs font-medium text-subtle">{shortMonth(ledger.key)}</span>
      <span className={cx('num text-sm font-bold', ledger.closing < 0 ? 'text-over' : 'text-ink')}>
        <Money value={ledger.closing} currency={BASE_CURRENCY} />
      </span>
      {showUsd && usd ? (
        <span className={cx('num text-xs', usd.closing < 0 ? 'text-over' : 'text-ink-2')}>
          <Money value={usd.closing} currency={USD} />
        </span>
      ) : null}
      {delta !== null ? (
        <span dir="ltr" className={cx('num text-xs font-semibold', delta >= 0 ? 'text-brand-300' : 'text-rose-300')}>
          {delta >= 0 ? '▲' : '▼'} {formatMoney(Math.abs(delta))}
        </span>
      ) : null}
    </button>
  );
}
