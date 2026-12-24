import { useMemo, useState } from 'react';
import { ArrowLeftRight, Pencil } from 'lucide-react';
import { Button, Card, CardHead, Chips, EmptyState, FitMoney, Money } from '../../components/ui';
import { useFinance } from '../../finance/FinanceProvider';
import { cx } from '../../lib/cx';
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
import type { FinanceView, WalletView } from '../../lib/view';
import type { Transaction } from '../../types';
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
 * «أموالي»: ما تملكه الآن بكل عملة على حدة، ومن أين وصل إلى المحفظة، وكشف كامل لكل حركة، وعمليات الصرف.
 * كل رقم يُعرض بعملته الأصلية، والمعادل بالليرة تقدير بسعر الإعدادات. تظهر في صفحتها وفي «ملفي».
 */
export function MoneyOverview() {
  const { view } = useFinance();
  const [adjusting, setAdjusting] = useState<WalletView | null>(null);

  return (
    <>
      <EstimateCard view={view} />

      <section className="grid grid-cols-[minmax(0,1fr)] gap-3.5 md:grid-cols-2 lg:gap-4 2xl:grid-cols-3" aria-label="أموالك بكل عملة">
        {view.wallets.map((wallet) => (
          <WalletCard key={wallet.currency} wallet={wallet} fxRate={view.settings.fxRate} onAdjust={() => setAdjusting(wallet)} />
        ))}
      </section>

      <StatementCard />
      <ExchangesCard />

      <Card>
        <CardHead title="كيف تُحسب أرقامك" />
        <ul className="grid gap-2.5 text-[0.84rem] leading-relaxed text-ink-2">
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
    </>
  );
}

/** ما تملكه بكل العملات، مقدّراً بالليرة بسعر الإعدادات */
function EstimateCard({ view }: { view: FinanceView }) {
  const fx = view.settings.fxRate;
  const sum = (pick: (wallet: WalletView) => number) =>
    view.wallets.reduce((total, wallet) => total + (toBase(pick(wallet), wallet.currency, fx) ?? 0), 0);

  const cash = sum((wallet) => wallet.cash);
  const savings = sum((wallet) => wallet.savings);
  const owedToMe = sum((wallet) => wallet.owedToMe);
  const iOwe = sum((wallet) => wallet.iOwe);
  const net = cash + savings + owedToMe - iOwe;

  const parts = [
    { label: 'في المحفظة', value: cash, tone: 'text-white' },
    { label: 'في المدخرات', value: savings, tone: 'text-amber-200' },
    { label: 'ديون لك', value: owedToMe, tone: 'text-sky-200' },
    { label: 'ديون عليك', value: iOwe, tone: 'text-orange-200' },
  ];

  return (
    <section className="hero p-[22px] lg:p-7" aria-label="ما تملكه تقديراً بالليرة">
      <p className="text-[0.9rem] font-semibold">ما تملكه الآن، تقديراً بالليرة</p>
      <p className={cx('mt-2 font-bold leading-tight', net < 0 && 'text-rose-200')}>
        <FitMoney value={net} currency={BASE_CURRENCY} size="2.5rem" countUp />
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        {parts.map((part) => (
          <div key={part.label} className="min-w-0 rounded-2xl bg-black/20 px-3.5 py-3">
            <dt className="text-xs text-white/80">{part.label}</dt>
            <dd className={cx('mt-1 font-bold leading-snug', part.tone)}>
              <FitMoney value={part.value} currency={BASE_CURRENCY} size="1.06rem" />
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3.5 text-xs leading-relaxed text-white/80">
        التقدير بسعر {formatMoney(fx)} ل.س للدولار. الأرقام الأصلية في البطاقات أدناه.
        {view.unvaluedHoldings.length > 0 ? ` أصول لم تُقيَّم بالليرة: ${view.unvaluedHoldings.join('، ')}.` : ''}
      </p>
    </section>
  );
}

function WalletCard({ wallet, fxRate, onAdjust }: { wallet: WalletView; fxRate: number; onAdjust: () => void }) {
  const { currency, cash, savings, owedToMe, iOwe } = wallet;
  const net = cash + savings + owedToMe - iOwe;
  const estimate = currency === BASE_CURRENCY ? null : toBase(cash + savings, currency, fxRate);
  const rows = [
    { label: 'في المدخرات', value: savings, tone: 'text-savings' },
    { label: 'ديون لك لم تُسدَّد', value: owedToMe, tone: 'text-lent' },
    { label: 'ديون عليك لم تُسدَّد', value: iOwe, tone: 'text-borrowed' },
  ].filter((row) => row.value !== 0);

  return (
    <article className="card flex flex-col gap-3.5 p-[18px]" aria-label={`أموالك بـ${currency}`}>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[1.03rem] font-bold">{currency}</h2>
          {estimate !== null ? (
            <p className="text-xs text-subtle">
              ≈ <Money value={estimate} currency={BASE_CURRENCY} className="align-bottom" /> تقديراً
            </p>
          ) : null}
        </div>
        <Button variant="ghost" size="sm" className="shrink-0" onClick={onAdjust}>
          <Pencil size={14} aria-hidden="true" />
          تعديل الرصيد
        </Button>
      </header>

      <div>
        <p className="text-xs text-subtle">في المحفظة الآن</p>
        <p className={cx('mt-0.5 font-bold leading-tight', cash < 0 && 'text-over')}>
          <FitMoney value={cash} currency={currency} size="1.5rem" />
        </p>
      </div>

      {rows.length > 0 ? (
        <ul className="grid gap-2 text-[0.85rem]">
          {rows.map((row) => (
            <li key={row.label} className="flex items-center justify-between gap-3">
              <span className="text-ink-2">{row.label}</span>
              <Money value={row.value} currency={currency} className={cx('font-semibold', row.tone)} />
            </li>
          ))}
        </ul>
      ) : null}

      <p className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3">
        <span className="font-semibold">صافي {currency}</span>
        <Money value={net} currency={currency} className={cx('font-bold', net < 0 ? 'text-over' : 'text-brand-200')} />
      </p>
    </article>
  );
}

/** كشف عملة واحدة: مجموع كل نوع حركة بأثره في المحفظة وفي المدخرات، ثم الحركات نفسها والرصيد بعد كل منها */
function StatementCard() {
  const { transactions, view } = useFinance();
  const openEntry = useOpenEntry();
  const [currency, setCurrency] = useState<string>(BASE_CURRENCY);
  const [shown, setShown] = useState(PAGE);

  const statement = useMemo(() => walletStatement(transactions, currency), [transactions, currency]);
  const newestFirst = useMemo(() => [...statement].reverse(), [statement]);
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
  const wallet = view.wallets.find((w) => w.currency === currency);

  return (
    <Card>
      <CardHead title="كشف الحركات" hint="كل حركة بأثرها في المحفظة والمدخرات، والرصيد بعدها" />
      <Chips
        label="اختيار العملة"
        options={view.wallets.map((w) => ({ value: w.currency, label: w.currency }))}
        value={currency}
        onChange={(next) => {
          setCurrency(next);
          setShown(PAGE);
        }}
        className="-mx-[18px] px-[18px]"
      />

      {statement.length === 0 ? (
        <EmptyState message="لا توجد حركات بهذه العملة بعد." />
      ) : (
        <>
          <table className="data-table mt-4">
            <caption className="sr-only">مجموع كل نوع حركة بـ{currency}</caption>
            <thead>
              <tr>
                <th scope="col">الحركة</th>
                <th scope="col">على المحفظة</th>
                <th scope="col">على المدخرات</th>
              </tr>
            </thead>
            <tbody>
              {byKind.map((row) => (
                <tr key={row.kind}>
                  <td className="text-ink-2">
                    {KIND_LABEL[row.kind]} <span className="text-xs text-subtle">({row.count})</span>
                  </td>
                  <td>
                    <SignedValue value={row.cash} />
                  </td>
                  <td>
                    <SignedValue value={row.savings} />
                  </td>
                </tr>
              ))}
              <tr className="font-bold">
                <td>الرصيد الحالي</td>
                <td className="text-brand-200">
                  <Money value={wallet?.cash ?? 0} />
                </td>
                <td className="text-savings">
                  <Money value={wallet?.savings ?? 0} />
                </td>
              </tr>
            </tbody>
          </table>

          <ul className="-mx-2.5 mt-4">
            {newestFirst.slice(0, shown).map((m) => (
              <li key={m.entry.id} className="border-t border-line-soft">
                <button
                  type="button"
                  onClick={() => openEntry(m.entry)}
                  className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-start transition-colors hover:bg-white/4 active:bg-white/6"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold leading-snug">{movementTitle(m)}</span>
                    <span className="block text-xs leading-relaxed text-subtle">{dayLabel(m.entry.date, view.today)}</span>
                  </span>
                  <span className="shrink-0 text-end leading-snug">
                    {m.cash !== 0 ? (
                      <span className="block font-bold">
                        <SignedValue value={m.cash} />
                      </span>
                    ) : (
                      <span className="block text-xs text-subtle">بلا أثر على المحفظة</span>
                    )}
                    {m.savings !== 0 ? (
                      <span className="block text-xs text-savings">
                        مدخرات{' '}
                        <span className="num" dir="ltr">
                          {m.savings > 0 ? '+' : '−'}
                          {formatMoney(Math.abs(m.savings))}
                        </span>
                      </span>
                    ) : null}
                    <span className="block text-xs text-muted">
                      الرصيد{' '}
                      <span className="num" dir="ltr">
                        {formatMoney(m.cashAfter)}
                      </span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <ShowMore left={newestFirst.length - shown} noun="حركة" onClick={() => setShown((n) => n + PAGE)} />
        </>
      )}
    </Card>
  );
}

/** عمليات الصرف: كل تحويل بين عملتين، وسعر الدولار الذي تم به */
function ExchangesCard() {
  const { transactions, view } = useFinance();
  const openEntry = useOpenEntry();
  const [shown, setShown] = useState(PAGE);
  const exchanges = useMemo(
    () => transactions.filter((t) => t.type === 'exchange').sort((a, b) => b.date.getTime() - a.date.getTime()),
    [transactions],
  );

  return (
    <Card>
      <CardHead title="عمليات الصرف" hint="كل تحويل بين عملتين، بالمبلغ الذي دفعته والذي استلمته" />
      {exchanges.length === 0 ? (
        <EmptyState message="لا توجد عمليات صرف بعد." />
      ) : (
        <>
          <ul className="-mx-2.5 -mt-1">
            {exchanges.slice(0, shown).map((t) => {
              const price = exchangeRate(t.amount, t.currency, t.toAmount ?? 0, t.toCurrency ?? '');
              return (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => openEntry(t)}
                    className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-start transition-colors hover:bg-white/4 active:bg-white/6"
                  >
                    <span className="grid size-[42px] shrink-0 place-items-center rounded-[13px] bg-brand-300/15 text-brand-200" aria-hidden="true">
                      <ArrowLeftRight size={20} />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-semibold leading-snug">
                        دفعت {formatMoney(t.amount)} {t.currency} واستلمت {formatMoney(t.toAmount ?? 0)} {t.toCurrency}
                      </span>
                      <span className="block text-xs leading-relaxed text-subtle">
                        {dayLabel(t.date, view.today)}
                        {price !== null ? ` · سعر الدولار ${formatMoney(price)} ل.س` : ''}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <ShowMore left={exchanges.length - shown} noun="عملية" onClick={() => setShown((n) => n + PAGE)} />
        </>
      )}
    </Card>
  );
}

function ShowMore({ left, noun, onClick }: { left: number; noun: string; onClick: () => void }) {
  if (left <= 0) return null;
  return (
    <Button variant="ghost" block className="mt-3" onClick={onClick}>
      عرض المزيد ({left} {noun})
    </Button>
  );
}

/** قيمة بإشارتها ولونها: داخلة خضراء، وخارجة حمراء */
function SignedValue({ value }: { value: number }) {
  if (value === 0) return <span className="text-subtle">0</span>;
  return (
    <span className={cx('num whitespace-nowrap', value > 0 ? 'text-income' : 'text-expense')} dir="ltr">
      {value > 0 ? '+' : '−'}
      {formatMoney(Math.abs(value))}
    </span>
  );
}
