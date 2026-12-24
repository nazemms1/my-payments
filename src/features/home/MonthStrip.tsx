import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHead, FitMoney } from '../../components/ui';
import { useFinance } from '../../finance/FinanceProvider';
import { cx } from '../../lib/cx';
import { BASE_CURRENCY, USD, formatMoney, type CashLedger } from '../../lib/finance';
import { monthLabel } from '../../lib/format';
import type { FinanceView } from '../../lib/view';

/**
 * متابعة الأشهر: رصيد الليرة بنهاية آخر ستة أشهر، مع فرق كل شهر عن سابقه.
 * الضغط على أي شهر يفتحه، فيظهر كشفه كاملاً.
 */
export function MonthStrip({ view }: { view: FinanceView }) {
  const { setMonth } = useFinance();
  const strip = useRef<HTMLOListElement>(null);

  // الشهر المعروض آخر الصف، فنمرّره إلى الوسط داخل صفه وحده دون تحريك الصفحة
  useEffect(() => {
    const list = strip.current;
    const chip = list?.querySelector('[aria-current]');
    if (!list || !chip) return;
    const box = list.getBoundingClientRect();
    const target = chip.getBoundingClientRect();
    list.scrollBy({ left: target.left + target.width / 2 - (box.left + box.width / 2) });
  }, [view.month]);

  const primary = view.history.find((item) => item.currency === BASE_CURRENCY);
  if (!primary) return null;
  const usd = view.history.find((item) => item.currency === USD);

  const start = primary.months.length - 6;
  const items = primary.months.slice(start).map((ledger, index) => ({
    ledger,
    previous: primary.months[start + index - 1] ?? null,
    usd: usd?.months.find((month) => month.key === ledger.key) ?? null,
  }));

  return (
    <Card>
      <CardHead
        title="متابعة الأشهر"
        hint="رصيد كل شهر بنهايته، ويبدأ الشهر التالي بمتبقيه"
        action={
          <Link to="/stats" className="shrink-0 text-[0.82rem] font-bold text-brand-200 hover:text-brand-100">
            التفاصيل
          </Link>
        }
      />

      <ol
        ref={strip}
        aria-label="آخر ستة أشهر"
        className="scroll-x -mx-[18px] gap-2.5 px-[18px] pb-0.5 lg:mx-0 lg:grid lg:grid-cols-2 lg:px-0 2xl:grid-cols-3"
      >
        {items.map(({ ledger, previous, usd: usdLedger }) => (
          <li key={ledger.key} className="flex w-[152px] shrink-0 lg:w-auto">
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
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? 'date' : undefined}
      className={cx(
        'press flex w-full min-w-0 flex-col gap-1 rounded-2xl border p-3 text-start',
        selected ? 'border-brand-300/50 bg-brand-300/12' : 'border-white/10 bg-black/15 hover:bg-white/5',
      )}
    >
      <span className="text-xs text-subtle">{monthLabel(ledger.key)}</span>
      <span className={cx('w-full font-bold', ledger.closing < 0 && 'text-over')}>
        <FitMoney value={ledger.closing} currency={BASE_CURRENCY} size="0.9rem" />
      </span>
      {usd && (usd.opening !== 0 || usd.closing !== 0) ? (
        <span className={cx('w-full', usd.closing < 0 ? 'text-over' : 'text-ink-2')}>
          <FitMoney value={usd.closing} currency={USD} size="0.78rem" />
        </span>
      ) : null}
      {delta !== null ? (
        <span dir="ltr" className={cx('mt-auto self-start text-xs font-bold', delta >= 0 ? 'text-brand-300' : 'text-rose-300')}>
          {delta >= 0 ? '▲' : '▼'} {formatMoney(Math.abs(delta))}
        </span>
      ) : null}
    </button>
  );
}
