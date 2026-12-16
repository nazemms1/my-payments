import { Link } from 'react-router-dom';
import { Card, CardHead, Money } from '../../components/ui';
import { cx } from '../../lib/cx';
import { shiftMonth, type CashLedger } from '../../lib/finance';
import { monthLabel } from '../../lib/format';
import type { FinanceView } from '../../lib/view';

/** كشف الشهر لكل عملة: يبدأ بالمرحّل، ثم كل حركة، وينتهي بالمتبقي الذي ينتقل للشهر التالي */
export function LedgerCard({ view }: { view: FinanceView }) {
  const nextLabel = monthLabel(shiftMonth(view.month, 1));

  return (
    <Card>
      <CardHead title="كشف الشهر" hint={`المتبقي ينتقل تلقائياً إلى ${nextLabel}`} />
      <div className="grid gap-7">
        {view.ledgers.map((ledger) => (
          <LedgerBlock key={ledger.currency} ledger={ledger} nextLabel={nextLabel} />
        ))}
      </div>
      <Link to="/money" className="mt-5 inline-block text-sm font-semibold text-brand-200 hover:text-brand-100">
        أموالي: كل ما أملكه، وكشف كل حركة ←
      </Link>
    </Card>
  );
}

interface Line {
  label: string;
  value: number;
  sign: '+' | '−' | '';
  tone: string;
}

function LedgerBlock({ ledger, nextLabel }: { ledger: CashLedger; nextLabel: string }) {
  const lines: Line[] = [
    { label: 'المرحّل من الشهر السابق', value: ledger.opening, sign: '', tone: 'text-ink-2' },
    { label: 'الدخل', value: ledger.income, sign: '+', tone: 'text-income' },
    { label: 'سداد ديون لك', value: ledger.debtIn, sign: '+', tone: 'text-lent' },
    { label: 'صرف من عملة أخرى', value: ledger.exchangeIn, sign: '+', tone: 'text-brand-200' },
    { label: 'سحب من المدخرات', value: ledger.savingsOut, sign: '+', tone: 'text-savings' },
    { label: 'تسوية الرصيد', value: ledger.adjustment, sign: ledger.adjustment < 0 ? '−' : '+', tone: 'text-ink-2' },
    { label: 'المصاريف', value: ledger.expense, sign: '−', tone: 'text-expense' },
    { label: 'سداد ديون عليك', value: ledger.debtOut, sign: '−', tone: 'text-borrowed' },
    { label: 'صرف إلى عملة أخرى', value: ledger.exchangeOut, sign: '−', tone: 'text-brand-200' },
    { label: 'نقل إلى المدخرات', value: ledger.savingsIn, sign: '−', tone: 'text-savings' },
  ];
  // المرحّل يظهر دائماً، والبقية تظهر إن كان لها قيمة فقط
  const visible = lines.filter((line, index) => index === 0 || line.value !== 0);

  // نسب الحركة من مجموع ما خرج وما بقي، فتكتمل الشريط دائماً إلى 100%
  const spent = ledger.expense + ledger.debtOut;
  const saved = ledger.savingsIn;
  const remaining = Math.max(0, ledger.closing);
  const total = spent + saved + remaining;
  const pct = (value: number) => (total > 0 ? Math.round((value / total) * 100) : 0);

  const closingNegative = ledger.closing < 0;

  return (
    <section className="grid gap-4" aria-label={`كشف ${ledger.currency}`}>
      <p className="text-sm font-semibold">{ledger.currency}</p>

      <ul className="grid gap-2.5">
        {visible.map((line) => (
          <li key={line.label} className="flex items-center justify-between gap-3 text-sm">
            <span className="text-ink-2">{line.label}</span>
            <span className={cx('num font-medium', line.tone)}>
              <span dir="ltr">
                {line.sign ? `${line.sign} ` : ''}
                <Money value={Math.abs(line.value)} currency={ledger.currency} />
              </span>
            </span>
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3">
        <span className="font-semibold">المتبقي بنهاية الشهر</span>
        <span className={cx('text-lg font-bold', closingNegative ? 'text-over' : 'text-brand-200')}>
          {closingNegative ? '−' : ''}
          <Money value={Math.abs(ledger.closing)} currency={ledger.currency} />
        </span>
      </div>

      {total > 0 ? (
        <div className="grid gap-2">
          <div className="flex h-3 overflow-hidden rounded-full bg-black/35" role="img" aria-label={`توزيع حركة ${ledger.currency}`}>
            <div className="bg-expense transition-[width] duration-500" style={{ width: `${pct(spent)}%` }} />
            <div className="bg-savings transition-[width] duration-500" style={{ width: `${pct(saved)}%` }} />
            <div className="bg-brand-400 transition-[width] duration-500" style={{ width: `${pct(remaining)}%` }} />
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-subtle">
            <span>
              <span className="me-1.5 inline-block size-2 rounded-full bg-expense align-middle" aria-hidden="true" />
              خرج {pct(spent)}%
            </span>
            <span>
              <span className="me-1.5 inline-block size-2 rounded-full bg-savings align-middle" aria-hidden="true" />
              للمدخرات {pct(saved)}%
            </span>
            <span>
              <span className="me-1.5 inline-block size-2 rounded-full bg-brand-400 align-middle" aria-hidden="true" />
              متبقٍ {pct(remaining)}%
            </span>
          </div>
        </div>
      ) : null}

      <p className="text-xs leading-relaxed text-subtle">
        {closingNegative ? (
          <>
            عجز <Money value={Math.abs(ledger.closing)} currency={ledger.currency} className="text-ink-2" /> ينقص من رصيد {nextLabel}
            حتى يُعالج.
          </>
        ) : (
          <>
            المتبقي <Money value={ledger.closing} currency={ledger.currency} className="text-ink-2" /> يُرحَّل إلى {nextLabel} ويبدأ
            به رصيده.
          </>
        )}
      </p>
    </section>
  );
}
