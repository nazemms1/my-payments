import { Card, CardHead, FitMoney, Money, ProgressBar, StatBox } from '../../components/ui';
import { toneForPct } from '../../components/ui/tones';
import { BASE_CURRENCY } from '../../lib/finance';
import type { FinanceView } from '../../lib/view';

/** ميزانية الصرف: سقف الاحتياجات والرغبات معاً، وما صُرف منه، والمسموح يومياً */
export function BudgetCard({ view }: { view: FinanceView }) {
  const { budget, monthPlan: mp, stats, budgetPlan: plan } = view;

  return (
    <Card>
      <CardHead
        title="ميزانية الصرف"
        hint={budget > 0 ? `${plan.spendPct}% من الراتب للاحتياجات والرغبات` : 'تظهر بعد تسجيل الراتب'}
      />

      {budget <= 0 ? (
        <p className="text-[0.82rem] text-subtle">سجّل الراتب ليُحسب سقف الصرف والمسموح يومياً.</p>
      ) : (
        <>
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-subtle">صُرف هذا الشهر</p>
              <p className="mt-0.5 font-bold leading-tight">
                <FitMoney value={stats.expense} currency={BASE_CURRENCY} size="1.4rem" />
              </p>
            </div>
            <div className="shrink-0 text-end">
              <p className="text-xs text-subtle">من الميزانية</p>
              <p className="mt-0.5 font-semibold text-ink-2">
                <Money value={budget} currency={BASE_CURRENCY} />
              </p>
            </div>
          </div>

          <ProgressBar className="mt-3.5" value={mp.usedPct ?? 0} tone={toneForPct(mp.usedPct)} label="نسبة الصرف من الميزانية" />

          <div className="mt-4 grid grid-cols-3 gap-2">
            <StatBox label="المتبقي" value={mp.remainingBudget} />
            <StatBox label="المسموح يومياً" value={mp.dailyAllowance} />
            <StatBox label="المتوقع بالنهاية" value={mp.projected} />
          </div>

          <div className="mt-3 grid gap-0.5 text-xs leading-relaxed text-subtle">
            <p>المسموح يومياً = الميزانية ÷ {mp.daysInMonth} يوماً من أيام الشهر كاملة.</p>
            <p>
              الادخار المستهدف <Money value={plan.savingsAmount} currency={BASE_CURRENCY} className="align-bottom text-ink-2" />، والمحقق{' '}
              <Money value={stats.saved} className="align-bottom text-ink-2" />.
            </p>
          </div>
        </>
      )}
    </Card>
  );
}
