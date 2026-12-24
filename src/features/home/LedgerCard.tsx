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
      <div className="grid gap-6">
        {view.ledgers.map((ledger) => (
          <LedgerBlock key={ledger.currency} ledger={ledger} nextLabel={nextLabel} />
        ))}
      </div>
      <Link to="/money" className="mt-4 inline-block py-1 text-[0.88rem] font-bold text-brand-200 hover:text-brand-100">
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
    { label: 'المرحّل من الشهر السابق', value: ledger.opening, sign: ledger.opening < 0 ? '−' : '', tone: 'text-ink-2' },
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

  // نسب الحركة من مجموع ما خرج وما بقي، فيكتمل الشريط دائماً إلى 100%
  const shares = [
    { label: 'خرج', value: ledger.expense + ledger.debtOut, color: 'bg-expense' },
    { label: 'للمدخرات', value: ledger.savingsIn, color: 'bg-savings' },
    { label: 'متبقٍ', value: Math.max(0, ledger.closing), color: 'bg-brand-400' },
  ];
  const total = shares.reduce((sum, share) => sum + share.value, 0);
  const pct = (value: number) => Math.round((value / total) * 100);

  const deficit = ledger.closing < 0;

  return (
    <section aria-label={`كشف ${ledger.currency}`}>
      <p className="font-bold">{ledger.currency}</p>

      <ul className="mt-2.5 grid gap-2 text-[0.85rem]">
        {visible.map((line) => (
          <li key={line.label} className="flex items-center justify-between gap-3">
            <span className="text-ink-2">{line.label}</span>
            <Signed sign={line.sign} value={line.value} currency={ledger.currency} className={cx('font-semibold', line.tone)} />
          </li>
        ))}
      </ul>

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
        <span className="font-bold">المتبقي بنهاية الشهر</span>
        <Signed
          sign={deficit ? '−' : ''}
          value={ledger.closing}
          currency={ledger.currency}
          className={cx('text-[1.06rem] font-bold', deficit ? 'text-over' : 'text-brand-200')}
        />
      </div>

      {total > 0 ? (
        <>
          <div className="mt-3 flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={`توزيع حركة ${ledger.currency}`}>
            {shares.map((share) =>
              pct(share.value) > 0 ? (
                <div key={share.label} className={cx('fill-in', share.color)} style={{ width: `${pct(share.value)}%` }} />
              ) : null,
            )}
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-3.5 gap-y-1 text-xs text-subtle">
            {shares.map((share) => (
              <li key={share.label} className="flex items-center gap-1.5">
                <span className={cx('size-2 rounded-full', share.color)} aria-hidden="true" />
                {share.label} {pct(share.value)}%
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <p className="mt-2.5 text-xs leading-relaxed text-subtle">
        {deficit ? (
          <>
            عجز <Money value={Math.abs(ledger.closing)} currency={ledger.currency} className="align-bottom text-ink-2" /> ينقص من رصيد{' '}
            {nextLabel} حتى يُعالج.
          </>
        ) : (
          <>
            المتبقي <Money value={ledger.closing} currency={ledger.currency} className="align-bottom text-ink-2" /> يُرحَّل إلى {nextLabel}{' '}
            ويبدأ به رصيده.
          </>
        )}
      </p>
    </section>
  );
}

/** مبلغ تسبقه إشارته، والقيمة نفسها بلا إشارة كي لا تتكرر */
function Signed({ sign, value, currency, className }: { sign: string; value: number; currency: string; className: string }) {
  return (
    <span className={cx('whitespace-nowrap', className)} dir="ltr">
      {sign ? `${sign} ` : ''}
      <Money value={Math.abs(value)} currency={currency} className="align-bottom" />
    </span>
  );
}
