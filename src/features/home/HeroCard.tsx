import { HandCoins, Mic, PiggyBank, Plus } from 'lucide-react';
import { Button, Money, StatusPill, type Tone } from '../../components/ui';
import { cx } from '../../lib/cx';
import { BASE_CURRENCY, type Alert } from '../../lib/finance';
import { monthLabel } from '../../lib/format';
import { debtTotals, type FinanceView } from '../../lib/view';
import { useSheets } from '../sheets/SheetsProvider';

/** الحالة العامة من أخطر تنبيه */
export function statusOf(alerts: Alert[]): { tone: Tone; label: string } {
  const top = alerts[0]?.level;
  if (top === 'danger') return { tone: 'over', label: 'تحتاج انتباهاً' };
  if (top === 'warn') return { tone: 'warn', label: 'اقتربت من الحد' };
  return { tone: 'ok', label: 'وضعك مستقر' };
}

/**
 * البطاقة الرئيسية: رصيد كل عملة على حدة بنهاية الشهر المعروض، مع المرحّل من الشهر السابق
 * وتقدّم الشهر، والديون، والإجراءات السريعة.
 */
export function HeroCard({ view }: { view: FinanceView }) {
  const sheets = useSheets();
  const status = statusOf(view.alerts);
  const totals = debtTotals(view.debts);
  const { monthPlan: plan } = view;

  const primary = view.ledgers.find((ledger) => ledger.currency === BASE_CURRENCY);
  const others = view.ledgers.filter((ledger) => ledger.currency !== BASE_CURRENCY);
  const closing = primary?.closing ?? 0;
  const opening = primary?.opening ?? 0;
  const negative = closing < 0;
  const progress = plan.daysInMonth > 0 ? (plan.elapsed / plan.daysInMonth) * 100 : 0;

  return (
    <section className="glass-hero p-6 sm:p-7" aria-label="ملخص المحفظة">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-white/75">
          {plan.current ? 'رصيدك الآن' : `رصيدك بنهاية ${monthLabel(view.month)}`}
        </p>
        <StatusPill tone={status.tone}>{status.label}</StatusPill>
      </div>

      <p className={cx('mt-3 text-4xl font-bold tracking-tight sm:text-5xl', negative && 'text-rose-200')}>
        <Money value={closing} currency={BASE_CURRENCY} />
      </p>

      <p className="mt-2 text-sm text-white/70">
        {opening === 0 ? (
          'لم يُرحَّل شيء من الشهر السابق.'
        ) : (
          <>
            المرحّل من الشهر السابق <Money value={opening} currency={BASE_CURRENCY} className="text-white" />
          </>
        )}
      </p>

      {others.length > 0 ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {others.map((ledger) => (
            <div key={ledger.currency} className="rounded-2xl bg-black/20 p-4 ring-1 ring-white/10">
              <p className="text-xs text-white/65">{ledger.currency} بنهاية الشهر</p>
              <p className={cx('mt-1 text-2xl font-bold', ledger.closing < 0 && 'text-rose-200')}>
                <Money value={ledger.closing} currency={ledger.currency} />
              </p>
              <p className="mt-1 text-xs text-white/60">
                المرحّل <Money value={ledger.opening} currency={ledger.currency} />
              </p>
            </div>
          ))}
        </div>
      ) : null}

      {plan.current ? (
        <div className="mt-6">
          <div className="flex justify-between text-xs text-white/65">
            <span>
              مضى {plan.elapsed} من {plan.daysInMonth} يوماً
            </span>
            <span className="num">{Math.round(progress)}%</span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15" role="progressbar" aria-label="تقدم الشهر" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-white/70 transition-[width] duration-700" style={{ width: `${progress}%` }} />
          </div>
        </div>
      ) : null}

      {totals.owedToMe > 0 || totals.iOwe > 0 ? (
        <div className="mt-5 flex flex-wrap gap-2">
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
