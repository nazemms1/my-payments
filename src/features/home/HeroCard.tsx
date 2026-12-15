import { HandCoins, Mic, PiggyBank, Plus } from 'lucide-react';
import { Button, Money, StatusPill, type Tone } from '../../components/ui';
import { BASE_CURRENCY } from '../../lib/finance';
import { useSheets } from '../sheets/SheetsProvider';
import { debtTotals, type FinanceView } from '../../lib/view';
import type { Alert } from '../../lib/finance';

/** الحالة العامة من أخطر تنبيه */
export function statusOf(alerts: Alert[]): { tone: Tone; label: string } {
  const top = alerts[0]?.level;
  if (top === 'danger') return { tone: 'over', label: 'تحتاج انتباهاً' };
  if (top === 'warn') return { tone: 'warn', label: 'اقتربت من الحد' };
  return { tone: 'ok', label: 'وضعك مستقر' };
}

/** البطاقة الرئيسية: الرصيد بالليرة السورية، والديون، والإجراءات السريعة */
export function HeroCard({ view }: { view: FinanceView }) {
  const sheets = useSheets();
  const status = statusOf(view.alerts);
  const totals = debtTotals(view.debts);
  const { income, saved } = view.stats;
  const savingsRate = income > 0 ? Math.round((saved / income) * 100) : null;
  const negative = view.wallet < 0;

  return (
    <section className="glass-hero p-6 sm:p-7" aria-label="ملخص المحفظة">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-white/75">الرصيد المتاح بالليرة السورية</p>
        <StatusPill tone={status.tone}>{status.label}</StatusPill>
      </div>

      <p className={`mt-3 text-4xl font-bold tracking-tight sm:text-5xl ${negative ? 'text-rose-200' : ''}`}>
        <Money value={view.wallet} currency={BASE_CURRENCY} />
      </p>

      <p className="mt-2 text-sm text-white/70">
        {savingsRate === null
          ? 'أضف دخل الشهر لتظهر نسبة الادخار.'
          : `ادخرت ${savingsRate}% من دخل الشهر حتى الآن.`}
      </p>

      {totals.owedToMe > 0 || totals.iOwe > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {totals.iOwe > 0 ? (
            <span className="rounded-full bg-borrowed/20 px-3 py-1 text-xs font-semibold text-orange-100 ring-1 ring-borrowed/40">
              عليك <Money value={totals.iOwe} currency={BASE_CURRENCY} />
            </span>
          ) : null}
          {totals.owedToMe > 0 ? (
            <span className="rounded-full bg-lent/20 px-3 py-1 text-xs font-semibold text-sky-100 ring-1 ring-lent/40">
              لك <Money value={totals.owedToMe} currency={BASE_CURRENCY} />
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="mt-6 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <Button variant="ghost" size="sm" className="!bg-white/10 !text-white" onClick={() => sheets.openTransaction()}>
          <Plus size={16} aria-hidden="true" />
          عملية
        </Button>
        <Button variant="ghost" size="sm" className="!bg-white/10 !text-white" onClick={() => sheets.openVoice()}>
          <Mic size={16} aria-hidden="true" />
          تسجيل صوتي
        </Button>
        <Button variant="ghost" size="sm" className="!bg-white/10 !text-white" onClick={() => sheets.openSalary(view.recordedSalary)}>
          <PiggyBank size={16} aria-hidden="true" />
          الراتب
        </Button>
        <Button variant="ghost" size="sm" className="!bg-white/10 !text-white" onClick={() => sheets.openDebt()}>
          <HandCoins size={16} aria-hidden="true" />
          دين
        </Button>
      </div>
    </section>
  );
}
