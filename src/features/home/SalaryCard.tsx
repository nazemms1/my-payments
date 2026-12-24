import { Button, Card, CardHead, FitMoney, Money, ProgressBar } from '../../components/ui';
import { toneForState } from '../../components/ui/tones';
import { BASE_CURRENCY, formatMoney } from '../../lib/finance';
import { monthLabel, shortDate } from '../../lib/format';
import type { FinanceView } from '../../lib/view';
import { useSheets } from '../sheets/SheetsProvider';

/** الراتب الشهري: قيمته بالليرة، وكيف تم قبضه، وتوزيعه على الاحتياجات والرغبات والادخار */
export function SalaryCard({ view }: { view: FinanceView }) {
  const sheets = useSheets();
  const { recordedSalary: recorded, salary, budgetPlan: plan, usage, settings } = view;

  const hint = recorded
    ? 'مسجّل بالسعر الذي قُبض به فعلاً'
    : salary.source === 'carried'
      ? `مُرحَّل من راتب ${monthLabel(salary.fromKey ?? view.month)}`
      : salary.source === 'expected'
        ? 'متوقع بسعر الإعدادات التقديري'
        : 'لم يُسجَّل بعد لهذا الشهر';

  return (
    <Card>
      <CardHead
        title="الراتب الشهري"
        hint={hint}
        action={
          <Button variant={recorded ? 'ghost' : 'primary'} size="sm" className="shrink-0" onClick={() => sheets.openSalary(recorded)}>
            {recorded ? 'تعديل' : 'تسجيل الراتب'}
          </Button>
        }
      />

      {salary.amount > 0 ? (
        <>
          <p className="font-bold leading-tight">
            <FitMoney value={salary.amount} currency={BASE_CURRENCY} size="1.75rem" />
          </p>
          <p className="mt-1 text-[0.82rem] text-subtle">
            {recorded
              ? `${formatMoney(recorded.salaryUsd ?? 0)} دولار بسعر ${formatMoney(recorded.rate ?? 0)} ل.س · ${shortDate(recorded.date)}`
              : salary.source === 'carried'
                ? 'يبقى هذا الراتب حتى تسجّل راتب الشهر إن تغيّر'
                : `${formatMoney(settings.salaryUsd)} دولار × ${formatMoney(settings.fxRate)} ل.س (تقديري)`}
          </p>

          <ul className="mt-4 grid gap-4">
            {plan.groups.map((group) => {
              const spent = usage.groups.find((g) => g.key === group.key);
              return (
                <li key={group.key}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-bold">
                      {group.label} <span className="text-xs font-normal text-subtle">{group.pct}%</span>
                    </span>
                    <Money value={group.amount} currency={BASE_CURRENCY} className="text-[0.85rem] text-ink-2" />
                  </div>
                  <ProgressBar
                    className="mt-1.5"
                    value={spent?.usedPct ?? 0}
                    tone={toneForState(spent?.state ?? 'none')}
                    label={`نسبة صرف ${group.label}`}
                  />
                  <p className="mt-1.5 text-xs text-subtle">
                    صُرف <Money value={spent?.spent ?? 0} className="align-bottom text-ink-2" /> · المتبقي{' '}
                    <Money value={spent?.remaining ?? group.amount} className="align-bottom text-ink-2" />
                  </p>
                </li>
              );
            })}
          </ul>

          {plan.unallocatedPct !== 0 ? (
            <p className="mt-4 rounded-xl bg-savings/10 p-3 text-xs text-savings">
              مجموع نسب الخطة {plan.totalPct}% وليس 100%. عدّلها من الإعدادات.
            </p>
          ) : null}
        </>
      ) : (
        <p className="text-[0.82rem] text-subtle">
          أدخل الراتب بالدولار وسعر القبض الفعلي، وسيُقسَّم تلقائياً حسب الاحتياجات والرغبات والادخار.
        </p>
      )}
    </Card>
  );
}
