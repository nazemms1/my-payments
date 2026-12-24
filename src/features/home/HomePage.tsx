import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { MonthBar } from '../../components/layout/MonthBar';
import { AlertTile, Card, CardHead, EmptyState, Money, ProgressBar } from '../../components/ui';
import { useFinance } from '../../finance/FinanceProvider';
import { monthKeyOf } from '../../lib/finance';
import { monthLabel } from '../../lib/format';
import type { FinanceView } from '../../lib/view';
import type { Transaction } from '../../types';
import { InstallBanner } from '../install/InstallBanner';
import { useOpenEntry } from '../sheets/useOpenEntry';
import { TransactionRow } from '../transactions/TransactionRow';
import { BudgetCard } from './BudgetCard';
import { HeroCard } from './HeroCard';
import { KpiRow } from './KpiRow';
import { LedgerCard } from './LedgerCard';
import { MonthStrip } from './MonthStrip';
import { SalaryCard } from './SalaryCard';

/**
 * الصفحة الرئيسية للشهر المعروض.
 * على الجوال تتكدس البطاقات بترتيب تطبيق الموبايل، وعلى الحاسوب تُرتَّب في شبكة من 12 عموداً.
 */
export function HomePage() {
  const { view, month, transactions } = useFinance();

  const recent = useMemo(
    () => transactions.filter((t) => monthKeyOf(t.date) === month).slice(0, 5),
    [transactions, month],
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3.5 lg:grid-cols-12 lg:gap-4">
      <div className="grid gap-3.5 lg:col-span-12">
        <MonthBar />
        <InstallBanner />
      </div>

      <div className="grid lg:col-span-8">
        <HeroCard view={view} />
      </div>
      <div className="grid lg:col-span-4">
        <AlertsCard view={view} />
      </div>

      <div className="grid min-w-0 lg:col-span-7">
        <LedgerCard view={view} />
      </div>
      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] lg:col-span-5">
        <MonthStrip view={view} />
      </div>

      <div className="lg:col-span-12">
        <KpiRow view={view} />
      </div>

      <div className="grid lg:col-span-6">
        <SalaryCard view={view} />
      </div>
      <div className="grid lg:col-span-6">
        <BudgetCard view={view} />
      </div>

      <div className="grid min-w-0 lg:col-span-7">
        <RecentCard month={month} recent={recent} />
      </div>
      <div className="grid lg:col-span-5">
        <CategoriesCard view={view} />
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
        <EmptyState message="لا توجد تنبيهات الآن." />
      ) : (
        <ul className="grid gap-2">
          {view.alerts.slice(0, 4).map((alert, index) => (
            <li key={`${alert.title}-${index}`}>
              <AlertTile alert={alert} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** آخر خمس عمليات في الشهر، وتفتح كل واحدة للتعديل */
function RecentCard({ month, recent }: { month: string; recent: Transaction[] }) {
  const openEntry = useOpenEntry();
  return (
    <Card>
      <CardHead
        title="آخر العمليات"
        hint={monthLabel(month)}
        action={
          <Link to="/transactions" className="shrink-0 text-[0.82rem] font-bold text-brand-200 hover:text-brand-100">
            عرض الكل
          </Link>
        }
      />
      {recent.length === 0 ? (
        <EmptyState message="لا توجد عمليات في هذا الشهر بعد." />
      ) : (
        <div className="-mx-2.5 -mb-2">
          {recent.map((tx) => (
            <TransactionRow key={tx.id} tx={tx} onClick={() => openEntry(tx)} />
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
        <EmptyState message="لا توجد مصاريف في هذا الشهر بعد." />
      ) : (
        <div className="grid gap-5">
          {groups.map((group) => (
            <section key={group.currency}>
              <h3 className="text-[0.82rem] font-bold text-ink-2">{group.currency}</h3>
              <ul className="mt-2.5 grid gap-3">
                {group.categories.slice(0, 6).map((category) => (
                  <li key={category.name}>
                    <div className="flex items-center justify-between gap-3">
                      <span className="min-w-0 truncate font-semibold">{category.name}</span>
                      <Money value={category.amount} currency={group.currency} className="shrink-0 text-[0.82rem] text-ink-2" />
                    </div>
                    <ProgressBar className="mt-1.5" value={category.pct} tone="brand" label={`${category.name} (${group.currency})`} />
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Card>
  );
}
