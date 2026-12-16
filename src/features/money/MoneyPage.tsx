import { useMemo, useState } from 'react';
import { Pencil } from 'lucide-react';
import { Button, Card, CardHead, Money } from '../../components/ui';
import { useFinance } from '../../finance/FinanceProvider';
import {
  BASE_CURRENCY,
  exchangeRate,
  formatMoney,
  toBase,
  walletStatement,
  type MovementKind,
  type WalletMovement,
} from '../../lib/finance';
import { dayLabel } from '../../lib/format';
import { cx } from '../../lib/cx';
import type { Transaction } from '../../types';
import type { WalletView } from '../../lib/view';
import { useOpenEntry } from '../sheets/useOpenEntry';
import { AdjustBalanceSheet } from './AdjustBalanceSheet';

const PAGE = 30;

const KIND_LABEL: Record<MovementKind, string> = {
  income: 'الدخل',
  expense: 'المصاريف من المحفظة',
  debtIn: 'سداد ديون لك',
  debtOut: 'سداد ديون عليك',
  exchangeIn: 'صرف من عملة أخرى',
  exchangeOut: 'صرف إلى عملة أخرى',
  savingsIn: 'إيداع في المدخرات',
  savingsOut: 'سحب من المدخرات',
  expenseFromSavings: 'مصروف من المدخرات',
  adjustment: 'تسوية الرصيد',
};

/** ترتيب البنود في جدول «من أين وإلى أين»: الداخل أولاً ثم الخارج */
const KIND_ORDER: readonly MovementKind[] = [
  'income',
  'debtIn',
  'exchangeIn',
  'savingsOut',
  'adjustment',
  'expense',
  'debtOut',
  'exchangeOut',
  'savingsIn',
  'expenseFromSavings',
];

/** عنوان الحركة في الكشف: الغرض إن وُجد، وإلا اسم نوعها */
function movementTitle(m: WalletMovement<Transaction>): string {
  const t = m.entry;
  if (t.isSalary) return 'راتب الشهر';
  if (m.kind === 'exchangeOut') return `صرف إلى ${t.toCurrency ?? ''}`.trim();
  if (m.kind === 'exchangeIn') return `صرف من ${t.currency}`;
  return t.note || t.item || KIND_LABEL[m.kind];
}

/**
 * «أموالي»: ما تملكه الآن بكل عملة على حدة، ومن أين وصل إلى المحفظة، وكشف كامل لكل حركة،
 * وعمليات الصرف. كل رقم يُعرض بعملته الأصلية، والمعادل بالليرة تقدير بسعر الإعدادات.
 */
export function MoneyPage() {
  const { transactions, view } = useFinance();
  const openEntry = useOpenEntry();
  const fx = view.settings.fxRate;
  const [adjusting, setAdjusting] = useState<WalletView | null>(null);
  const [selected, setSelected] = useState<string>(BASE_CURRENCY);
  const [movementsShown, setMovementsShown] = useState(PAGE);
  const [exchangesShown, setExchangesShown] = useState(PAGE);

  const toSyp = (value: number, currency: string): number => toBase(value, currency, fx) ?? 0;

  const totals = view.wallets.reduce(
    (acc, w) => ({
      cash: acc.cash + toSyp(w.cash, w.currency),
      savings: acc.savings + toSyp(w.savings, w.currency),
      owedToMe: acc.owedToMe + toSyp(w.owedToMe, w.currency),
      iOwe: acc.iOwe + toSyp(w.iOwe, w.currency),
    }),
    { cash: 0, savings: 0, owedToMe: 0, iOwe: 0 },
  );
  const netBase = totals.cash + totals.savings + totals.owedToMe - totals.iOwe;

  const statement = useMemo(() => walletStatement(transactions, selected), [transactions, selected]);
  const newestFirst = useMemo(() => [...statement].reverse(), [statement]);

  /** مجموع كل نوع حركة بأثره في المحفظة وفي المدخرات، ليتطابق الجدول مع الرصيد */
  const byKind = useMemo(() => {
    const sums = new Map<MovementKind, { cash: number; savings: number; count: number }>();
    for (const m of statement) {
      const row = sums.get(m.kind) ?? { cash: 0, savings: 0, count: 0 };
      row.cash += m.cash;
      row.savings += m.savings;
      row.count += 1;
      sums.set(m.kind, row);
    }
    return KIND_ORDER.flatMap((kind) => {
      const row = sums.get(kind);
      return row ? [{ kind, ...row }] : [];
    });
  }, [statement]);

  const exchanges = useMemo(
    () => transactions.filter((t) => t.type === 'exchange').sort((a, b) => b.date.getTime() - a.date.getTime()),
    [transactions],
  );

  const selectedWallet = view.wallets.find((w) => w.currency === selected);

  return (
    <div className="grid gap-5">
      <header>
        <h1 className="text-2xl font-bold">أموالي</h1>
        <p className="text-sm text-subtle">ما بيدك الآن، وأين ذهب كل مبلغ، وكل عملة بقيمتها الأصلية</p>
      </header>

      <section className="glass-hero grid gap-4 p-5 sm:p-6" aria-label="ما تملكه تقديراً بالليرة">
        <div>
          <p className="text-sm text-subtle">ما تملكه الآن، تقديراً بالليرة</p>
          <p className={cx('num mt-1 text-3xl font-bold sm:text-4xl', netBase < 0 ? 'text-over' : 'text-brand-200')}>
            <Money value={netBase} currency={BASE_CURRENCY} />
          </p>
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <Stat label="في المحفظة" value={totals.cash} />
          <Stat label="في المدخرات" value={totals.savings} />
          <Stat label="ديون لك" value={totals.owedToMe} tone="text-lent" />
          <Stat label="ديون عليك" value={totals.iOwe} tone="text-borrowed" />
        </dl>
        <p className="text-xs leading-relaxed text-subtle">
          التقدير بسعر {formatMoney(fx)} ل.س للدولار. الأرقام الأصلية في البطاقات أدناه.
          {view.unvaluedHoldings.length > 0 ? ` أصول لم تُقيَّم بالليرة: ${view.unvaluedHoldings.join('، ')}.` : ''}
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-2" aria-label="أموالك بكل عملة">
        {view.wallets.map((wallet) => (
          <WalletCard
            key={wallet.currency}
            wallet={wallet}
            estimate={wallet.currency === BASE_CURRENCY ? null : toSyp(wallet.cash + wallet.savings, wallet.currency)}
            onAdjust={() => setAdjusting(wallet)}
          />
        ))}
      </section>

      <Card>
        <CardHead title="كشف الحركات" hint="كل حركة بأثرها في المحفظة والمدخرات، والرصيد بعدها" />
        <div className="grid gap-5">
          <div role="group" aria-label="اختيار العملة" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {view.wallets.map((wallet) => (
              <button
                key={wallet.currency}
                type="button"
                className="chip shrink-0"
                aria-pressed={selected === wallet.currency}
                onClick={() => {
                  setSelected(wallet.currency);
                  setMovementsShown(PAGE);
                }}
              >
                {wallet.currency}
              </button>
            ))}
          </div>

          {statement.length === 0 ? (
            <p className="py-6 text-center text-sm text-subtle">لا توجد حركات بهذه العملة بعد.</p>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[30rem] text-sm">
                  <thead>
                    <tr className="text-xs text-subtle">
                      <th scope="col" className="py-2 text-start font-medium">
                        الحركة
                      </th>
                      <th scope="col" className="py-2 text-end font-medium">
                        على المحفظة
                      </th>
                      <th scope="col" className="py-2 text-end font-medium">
                        على المدخرات
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {byKind.map((row) => (
                      <tr key={row.kind} className="border-t border-white/5">
                        <td className="py-2.5 text-ink-2">
                          {KIND_LABEL[row.kind]} <span className="text-xs text-subtle">({row.count})</span>
                        </td>
                        <td className="num py-2.5 text-end" dir="ltr">
                          <SignedValue value={row.cash} currency={selected} />
                        </td>
                        <td className="num py-2.5 text-end" dir="ltr">
                          <SignedValue value={row.savings} currency={selected} />
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t border-white/15 font-semibold">
                      <td className="py-2.5">الرصيد الحالي</td>
                      <td className="num py-2.5 text-end text-brand-200" dir="ltr">
                        <Money value={selectedWallet?.cash ?? 0} currency={selected} />
                      </td>
                      <td className="num py-2.5 text-end text-savings" dir="ltr">
                        <Money value={selectedWallet?.savings ?? 0} currency={selected} />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <ul className="grid gap-1">
                {newestFirst.slice(0, movementsShown).map((m) => (
                  <li key={m.entry.id}>
                    <button
                      type="button"
                      onClick={() => openEntry(m.entry)}
                      className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-start transition-colors hover:bg-white/5"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{movementTitle(m)}</span>
                        <span className="block text-xs text-subtle">{dayLabel(m.entry.date, view.today)}</span>
                      </span>
                      <span className="shrink-0 text-end">
                        {m.cash !== 0 ? (
                          <span className={cx('num block font-semibold', m.cash > 0 ? 'text-income' : 'text-expense')} dir="ltr">
                            {m.cash > 0 ? '+' : '−'}
                            {formatMoney(Math.abs(m.cash))}
                          </span>
                        ) : (
                          <span className="block text-xs text-subtle">بلا أثر على المحفظة</span>
                        )}
                        {m.savings !== 0 ? (
                          <span className="num block text-xs text-savings" dir="ltr">
                            مدخرات {m.savings > 0 ? '+' : '−'}
                            {formatMoney(Math.abs(m.savings))}
                          </span>
                        ) : null}
                        <span className="num block text-[0.72rem] text-muted" dir="ltr">
                          الرصيد {formatMoney(m.cashAfter)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>

              {newestFirst.length > movementsShown ? (
                <div className="flex justify-center">
                  <Button variant="ghost" onClick={() => setMovementsShown((n) => n + PAGE)}>
                    عرض المزيد ({newestFirst.length - movementsShown} حركة)
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </div>
      </Card>

      <Card>
        <CardHead title="عمليات الصرف" hint="كل تحويل بين عملتين، بالمبلغ الذي دفعته والذي استلمته" />
        {exchanges.length === 0 ? (
          <p className="py-6 text-center text-sm text-subtle">لا توجد عمليات صرف بعد.</p>
        ) : (
          <div className="grid gap-1">
            {exchanges.slice(0, exchangesShown).map((t) => {
              const price = exchangeRate(t.amount, t.currency, t.toAmount ?? 0, t.toCurrency ?? '');
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => openEntry(t)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl px-3 py-2.5 text-start transition-colors hover:bg-white/5"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-medium">
                      دفعت <span className="num">{formatMoney(t.amount)}</span> {t.currency} واستلمت{' '}
                      <span className="num">{formatMoney(t.toAmount ?? 0)}</span> {t.toCurrency}
                    </span>
                    <span className="block text-xs text-subtle">
                      {dayLabel(t.date, view.today)}
                      {price !== null ? ` · سعر الدولار ${formatMoney(price)} ل.س` : ''}
                    </span>
                  </span>
                </button>
              );
            })}
            {exchanges.length > exchangesShown ? (
              <div className="flex justify-center pt-2">
                <Button variant="ghost" onClick={() => setExchangesShown((n) => n + PAGE)}>
                  عرض المزيد ({exchanges.length - exchangesShown} عملية)
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </Card>

      <Card>
        <CardHead title="كيف تُحسب أرقامك" />
        <ul className="grid gap-2.5 text-sm leading-relaxed text-ink-2">
          <li>
            رصيد المحفظة = ما دخلها (دخل، وسداد ديون لك، وصرف من عملة أخرى، وسحب من المدخرات، وتسوية بالزيادة) ناقص ما خرج منها
            (مصاريف، وسداد ديون عليك، وصرف إلى عملة أخرى، وإيداع في المدخرات، وتسوية بالنقص).
          </li>
          <li>
            المدخرات مال منفصل عن المحفظة. لا تُنفق منها إلا إن سحبتها إلى المحفظة، أو اخترتها مصدراً للمصروف أو السداد.
          </li>
          <li>
            الصرف يحوّل المال من عملة إلى أخرى داخل المحفظة، ولا يُحسب دخلاً ولا مصروفاً. ما تستلمه بالدولار يصبح رصيد محفظة الدولار،
            فتُسدّد منه الديون بالدولار.
          </li>
          <li>
            تسوية الرصيد: إن كان عندك مال لم تسجّله، مثل مبلغ في البيت، فاضغط «تعديل الرصيد» وأدخل ما تملكه فعلاً، وسيُسجَّل الفرق تسوية.
          </li>
        </ul>
      </Card>

      {adjusting ? (
        <AdjustBalanceSheet
          currency={adjusting.currency}
          recordedCash={adjusting.cash}
          recordedSavings={adjusting.savings}
          onClose={() => setAdjusting(null)}
        />
      ) : null}
    </div>
  );
}

function Stat({ label, value, tone = 'text-ink' }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-2xl bg-black/20 p-3">
      <dt className="text-xs text-subtle">{label}</dt>
      <dd className={cx('num mt-1 truncate text-sm font-bold', tone)}>
        <Money value={value} currency={BASE_CURRENCY} />
      </dd>
    </div>
  );
}

function WalletCard({ wallet, estimate, onAdjust }: { wallet: WalletView; estimate: number | null; onAdjust: () => void }) {
  const net = wallet.cash + wallet.savings + wallet.owedToMe - wallet.iOwe;
  const rows = [
    { label: 'في المدخرات', value: wallet.savings, tone: 'text-savings' },
    { label: 'ديون لك لم تُسدَّد', value: wallet.owedToMe, tone: 'text-lent' },
    { label: 'ديون عليك لم تُسدَّد', value: wallet.iOwe, tone: 'text-borrowed' },
  ].filter((row) => row.value !== 0);

  return (
    <article className="glass grid gap-4 p-5" aria-label={`أموالك بـ${wallet.currency}`}>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-bold">{wallet.currency}</h2>
          {estimate !== null ? (
            <p className="text-xs text-subtle">
              ≈ <Money value={estimate} currency={BASE_CURRENCY} /> تقديراً
            </p>
          ) : null}
        </div>
        <Button variant="ghost" size="sm" onClick={onAdjust}>
          <Pencil size={14} aria-hidden="true" />
          تعديل الرصيد
        </Button>
      </header>

      <div>
        <p className="text-xs text-subtle">في المحفظة الآن</p>
        <p className={cx('num mt-1 text-2xl font-bold', wallet.cash < 0 ? 'text-over' : 'text-ink')}>
          <Money value={wallet.cash} currency={wallet.currency} />
        </p>
      </div>

      {rows.length > 0 ? (
        <ul className="grid gap-2 text-sm">
          {rows.map((row) => (
            <li key={row.label} className="flex items-center justify-between gap-3">
              <span className="text-ink-2">{row.label}</span>
              <span className={cx('num font-medium', row.tone)}>
                <Money value={row.value} currency={wallet.currency} />
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      <p className="flex items-center justify-between gap-3 border-t border-white/10 pt-3 text-sm">
        <span className="font-semibold">صافي {wallet.currency}</span>
        <span className={cx('num font-bold', net < 0 ? 'text-over' : 'text-brand-200')}>
          <Money value={net} currency={wallet.currency} />
        </span>
      </p>
    </article>
  );
}

function SignedValue({ value, currency }: { value: number; currency: string }) {
  if (value === 0) return <span className="text-subtle">0</span>;
  return (
    <span className={value > 0 ? 'text-income' : 'text-expense'}>
      {value > 0 ? '+' : '−'}
      {formatMoney(Math.abs(value))} <span className="text-xs text-muted">{currency}</span>
    </span>
  );
}
