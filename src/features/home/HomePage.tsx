import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Settings } from 'lucide-react';
import { useFinance } from '../../finance/FinanceProvider';
import { MonthBar } from '../../components/layout/MonthBar';
import { Card, CardHead, Money, ProgressBar } from '../../components/ui';
import { cx } from '../../lib/cx';
import { BASE_CURRENCY, compareValues, monthKeyOf, type AlertLevel, type Compare } from '../../lib/finance';
import { monthLabel } from '../../lib/format';
import type { FinanceView } from '../../lib/view';
import type { Transaction } from '../../types';
import { InstallBanner } from '../install/InstallBanner';
import { useOpenEntry } from '../sheets/useOpenEntry';
import { TransactionRow } from '../transactions/TransactionRow';
import { BudgetCard } from './BudgetCard';
import { HeroCard } from './HeroCard';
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
      <MonthBar
        trailing={
          <Link to="/settings" className="icon-btn" aria-label="الإعدادات" title="الإعدادات">
            <Settings size={18} />
          </Link>
        }
      />

      <InstallBanner />

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <HeroCard view={view} />
        </div>
        <div className="lg:col-span-4">
          <AlertsCard view={view} />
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

/** المصاريف مقسّمة حسب التصنيف، بنسبة كل تصنيف من إجمالي المصاريف */
function CategoriesCard({ view }: { view: FinanceView }) {
  return (
    <Card>
      <CardHead title="أكبر التصنيفات" hint="مصاريف الشهر حسب التصنيف" />
      {view.stats.categories.length === 0 ? (
        <p className="py-6 text-center text-sm text-subtle">لا توجد مصاريف في هذا الشهر بعد.</p>
      ) : (
        <ul className="grid gap-4">
          {view.stats.categories.slice(0, 6).map((category) => (
            <li key={category.name} className="grid gap-1.5">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="font-medium">{category.name}</span>
                <Money value={category.amount} currency={BASE_CURRENCY} className="text-ink-2" />
              </div>
              <ProgressBar value={category.pct} tone="brand" label={category.name} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** أربعة أرقام للشهر مع مقارنتها بالشهر السابق */
function KpiRow({ view }: { view: FinanceView }) {
  const { stats, prevStats } = view;
  const cells: Array<{ label: string; value: number; delta: Compare; goodWhenUp: boolean; tone: string }> = [
    { label: 'الدخل', value: stats.income, delta: compareValues(stats.income, prevStats.income), goodWhenUp: true, tone: 'text-income' },
    { label: 'المصاريف', value: stats.expense, delta: compareValues(stats.expense, prevStats.expense), goodWhenUp: false, tone: 'text-expense' },
    { label: 'المدخرات', value: stats.saved, delta: compareValues(stats.saved, prevStats.saved), goodWhenUp: true, tone: 'text-savings' },
    { label: 'المتبقي', value: stats.remaining, delta: compareValues(stats.remaining, prevStats.remaining), goodWhenUp: true, tone: 'text-lent' },
  ];

  return (
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="ملخص الشهر">
      {cells.map((cell) => (
        <div key={cell.label} className="glass p-4">
          <p className="text-xs font-medium text-subtle">{cell.label}</p>
          <p className={cx('mt-1.5 text-xl font-bold sm:text-2xl', cell.tone)}>
            <Money value={cell.value} />
          </p>
          <div className="mt-2">
            <Delta cmp={cell.delta} goodWhenUp={cell.goodWhenUp} />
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
