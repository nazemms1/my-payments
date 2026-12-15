import { Card, CardHead, Money, ProgressBar } from '../../components/ui';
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
        <p className="text-sm text-subtle">سجّل الراتب ليُحسب سقف الصرف والمسموح يومياً.</p>
      ) : (
        <>
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-xs text-subtle">صُرف هذا الشهر</p>
              <p className="mt-1 text-2xl font-bold">
                <Money value={stats.expense} currency={BASE_CURRENCY} />
              </p>
            </div>
            <div className="text-end">
              <p className="text-xs text-subtle">من الميزانية</p>
              <p className="mt-1 text-lg font-semibold text-ink-2">
                <Money value={budget} currency={BASE_CURRENCY} />
              </p>
            </div>
          </div>

          <ProgressBar
            className="mt-4"
            value={mp.usedPct ?? 0}
            tone={toneForPct(mp.usedPct)}
            label="نسبة الصرف من الميزانية"
          />

          <div className="mt-5 grid grid-cols-3 gap-3">
            <Stat label="المتبقي" value={mp.remainingBudget} />
            <Stat label="المسموح يومياً" value={mp.dailyAllowance} />
            <Stat label="المتوقع بالنهاية" value={mp.projected} />
          </div>

          <div className="mt-4 grid gap-1.5 text-xs leading-relaxed text-subtle">
            <p>المسموح يومياً = الميزانية ÷ {mp.daysInMonth} يوماً من أيام الشهر كاملة.</p>
            <p>
              الادخار المستهدف <Money value={plan.savingsAmount} currency={BASE_CURRENCY} className="text-ink-2" />، والمحقق{' '}
              <Money value={stats.saved} className="text-ink-2" />.
            </p>
          </div>
        </>
      )}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="rounded-2xl bg-black/20 p-3">
      <p className="text-xs text-subtle">{label}</p>
      <p className="mt-1 font-semibold">{value === null ? '—' : <Money value={value} />}</p>
    </div>
  );
}
