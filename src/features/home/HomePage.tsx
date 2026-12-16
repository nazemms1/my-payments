import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useFinance } from '../../finance/FinanceProvider';
import { MonthBar } from '../../components/layout/MonthBar';
import { Card, CardHead, Money, ProgressBar } from '../../components/ui';
import { cx } from '../../lib/cx';
import { BASE_CURRENCY, compareValues, monthKeyOf, type AlertLevel, type Compare, type CurrencyBreakdown } from '../../lib/finance';
import { monthLabel } from '../../lib/format';
import type { FinanceView } from '../../lib/view';
import type { Transaction } from '../../types';
import { InstallBanner } from '../install/InstallBanner';
import { useOpenEntry } from '../sheets/useOpenEntry';
import { TransactionRow } from '../transactions/TransactionRow';
import { BudgetCard } from './BudgetCard';
import { HeroCard } from './HeroCard';
import { LedgerCard } from './LedgerCard';
import { MonthStrip } from './MonthStrip';
import { SalaryCard } from './SalaryCard';

const ALERT_STYLE: Record<AlertLevel, string> = {
  danger: 'border-over/30 bg-over/10',
  warn: 'border-savings/30 bg-savings/10',
  info: 'border-lent/30 bg-lent/10',
  ok: 'border-brand-400/30 bg-brand-400/10',
};

/**
 * الصفحة الرئيسية للشهر المعروض.
 * على الجوال تتكدس البطاقات بترتيب الأهمية، وعلى الحاسوب تُرتَّب في شبكة من 12 عموداً.
 */
export function HomePage() {
  const { view, month, transactions } = useFinance();
  const openEntry = useOpenEntry();

  const recent = useMemo(
    () => transactions.filter((t) => monthKeyOf(t.date) === month).slice(0, 5),
    [transactions, month],
  );

  return (
    <div className="grid gap-5">
      <MonthBar />

      <InstallBanner />

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <HeroCard view={view} />
        </div>
        <div className="lg:col-span-4">
          <AlertsCard view={view} />
        </div>

        <div className="lg:col-span-7">
          <LedgerCard view={view} />
        </div>
        <div className="lg:col-span-5">
          <MonthStrip view={view} />
        </div>

        <div className="lg:col-span-12">
          <KpiRow view={view} />
        </div>

        <div className="lg:col-span-6">
          <SalaryCard view={view} />
        </div>
        <div className="lg:col-span-6">
          <BudgetCard view={view} />
        </div>

        <div className="lg:col-span-7">
          <RecentCard month={month} recent={recent} onOpen={openEntry} />
        </div>
        <div className="lg:col-span-5">
          <CategoriesCard view={view} />
        </div>
      </div>
    </div>
  );
}

/** أهم التنبيهات، والأخطر أولاً */
function AlertsCard({ view }: { view: FinanceView }) {
  return (
    <Card>
      <CardHead title="التنبيهات" hint="الأهم أولاً" />
      {view.alerts.length === 0 ? (
        <p className="py-6 text-center text-sm text-subtle">لا توجد تنبيهات الآن.</p>
      ) : (
        <ul className="grid gap-2">
          {view.alerts.slice(0, 4).map((alert, index) => (
            <li key={`${alert.title}-${index}`} className={cx('rounded-2xl border p-3.5', ALERT_STYLE[alert.level])}>
              <p className="font-semibold">{alert.title}</p>
              <p className="mt-0.5 text-sm text-ink-2">{alert.text}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** آخر خمس عمليات في الشهر، وتفتح كل واحدة للتعديل */
function RecentCard({
  month,
  recent,
  onOpen,
}: {
  month: string;
  recent: Transaction[];
  onOpen: (tx: Transaction) => void;
}) {
  return (
    <Card>
      <CardHead
        title="آخر العمليات"
        hint={monthLabel(month)}
        action={
          <Link to="/transactions" className="text-sm font-semibold text-brand-200 hover:text-brand-100">
            عرض الكل
          </Link>
        }
      />
      {recent.length === 0 ? (
        <p className="py-8 text-center text-sm text-subtle">لا توجد عمليات في هذا الشهر بعد.</p>
      ) : (
        <div className="grid gap-1">
          {recent.map((tx) => (
            <TransactionRow key={tx.id} tx={tx} onClick={() => onOpen(tx)} />
          ))}
        </div>
      )}
    </Card>
  );
}

/** المصاريف مقسّمة حسب التصنيف، لكل عملة على حدة، بنسبة كل تصنيف من مصاريف تلك العملة */
function CategoriesCard({ view }: { view: FinanceView }) {
  const groups = view.breakdown.filter((group) => group.categories.length > 0);
  return (
    <Card>
      <CardHead title="أكبر التصنيفات" hint="مصاريف الشهر حسب التصنيف، لكل عملة على حدة" />
      {groups.length === 0 ? (
        <p className="py-6 text-center text-sm text-subtle">لا توجد مصاريف في هذا الشهر بعد.</p>
      ) : (
        <div className="grid gap-6">
          {groups.map((group) => (
            <div key={group.currency} className="grid gap-4">
              <p className="text-sm font-semibold text-ink-2">{group.currency}</p>
              <ul className="grid gap-4">
                {group.categories.slice(0, 6).map((category) => (
                  <li key={category.name} className="grid gap-1.5">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium">{category.name}</span>
                      <Money value={category.amount} currency={group.currency} className="text-ink-2" />
                    </div>
                    <ProgressBar value={category.pct} tone="brand" label={`${category.name} (${group.currency})`} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

/**
 * أربعة أرقام للشهر، وكل رقم يظهر لكل عملة على حدة مع مقارنته بالشهر السابق لتلك العملة،
 * فلا يُجمع الدولار مع الليرة في رقم واحد.
 */
function KpiRow({ view }: { view: FinanceView }) {
  const cells: Array<{ label: string; pick: (group: CurrencyBreakdown) => number; goodWhenUp: boolean; tone: string }> = [
    { label: 'الدخل', pick: (group) => group.income, goodWhenUp: true, tone: 'text-income' },
    { label: 'المصاريف', pick: (group) => group.expense, goodWhenUp: false, tone: 'text-expense' },
    { label: 'المدخرات', pick: (group) => group.saved, goodWhenUp: true, tone: 'text-savings' },
    { label: 'المتبقي', pick: (group) => group.remaining, goodWhenUp: true, tone: 'text-lent' },
  ];

  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="ملخص الشهر">
      {cells.map((cell) => (
        <div key={cell.label} className="glass p-4">
          <p className="text-xs font-medium text-subtle">{cell.label}</p>
          <div className="mt-1.5 grid gap-3">
            {view.breakdown.length === 0 ? (
              <p className={cx('text-xl font-bold sm:text-2xl', cell.tone)}>
                <Money value={0} currency={BASE_CURRENCY} />
              </p>
            ) : (
              view.breakdown.map((group) => {
                const previous = view.prevBreakdown.find((prev) => prev.currency === group.currency);
                const current = cell.pick(group);
                const delta = compareValues(current, previous ? cell.pick(previous) : 0);
                return (
                  <div key={group.currency}>
                    <p className={cx('text-xl font-bold sm:text-2xl', cell.tone)}>
                      <Money value={current} currency={group.currency} />
                    </p>
                    <div className="mt-1">
                      <Delta cmp={delta} goodWhenUp={cell.goodWhenUp} />
                    </div>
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

function Delta({ cmp, goodWhenUp }: { cmp: Compare; goodWhenUp: boolean }) {
  if (cmp.pct === null) return <span className="text-xs text-subtle">بلا مقارنة للشهر السابق</span>;
  const up = cmp.diff >= 0;
  const good = up === goodWhenUp;
  return (
    <span dir="ltr" className={cx('num text-xs font-semibold', good ? 'text-brand-300' : 'text-rose-300')}>
      {up ? '▲' : '▼'} {Math.abs(cmp.pct).toFixed(0)}% عن الشهر السابق
    </span>
  );
}
