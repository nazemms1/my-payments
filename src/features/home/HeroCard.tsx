import { Banknote, Handshake, Mic, Wallet, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { FitMoney, Money, StatusPill, type Tone } from '../../components/ui';
import { cx } from '../../lib/cx';
import { BASE_CURRENCY, type Alert } from '../../lib/finance';
import { monthLabel } from '../../lib/format';
import { debtTotals, type FinanceView } from '../../lib/view';
import { useSheets } from '../sheets/SheetsProvider';

/** الحالة العامة من أخطر تنبيه */
function statusOf(alerts: Alert[]): { tone: Tone; label: string } {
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
  const progress = plan.daysInMonth > 0 ? Math.round((plan.elapsed / plan.daysInMonth) * 100) : 0;

  return (
    <section className="hero flex flex-col p-[22px] lg:p-7" aria-label="ملخص المحفظة">
      <div className="flex items-start justify-between gap-3">
        <p className="pt-0.5 text-[0.9rem] font-semibold">
          {plan.current ? 'رصيدك الآن' : `رصيدك بنهاية ${monthLabel(view.month)}`}
        </p>
        <StatusPill tone={status.tone} onHero>
          {status.label}
        </StatusPill>
      </div>

      <p className={cx('mt-2.5 font-bold leading-tight', closing < 0 && 'text-rose-200')}>
        <FitMoney value={closing} currency={BASE_CURRENCY} size="2.75rem" countUp />
      </p>

      <p className="mt-1.5 text-[0.82rem] text-white/85">
        {opening === 0 ? (
          'لم يُرحَّل شيء من الشهر السابق.'
        ) : (
          <>
            المرحّل من الشهر السابق <Money value={opening} currency={BASE_CURRENCY} className="align-bottom font-semibold text-white" />
          </>
        )}
      </p>

      {others.length > 0 ? (
        <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {others.map((ledger) => (
            <li key={ledger.currency} className="flex items-center gap-3 rounded-2xl bg-black/18 px-3.5 py-3">
              <span className="shrink-0">
                <span className="block text-[0.82rem] text-white/85">{ledger.currency} بنهاية الشهر</span>
                {ledger.opening !== 0 ? (
                  <span className="block text-xs text-white/75">
                    المرحّل <Money value={ledger.opening} className="align-bottom" />
                  </span>
                ) : null}
              </span>
              <span className={cx('min-w-0 flex-1 text-end font-bold leading-tight', ledger.closing < 0 && 'text-rose-200')}>
                <FitMoney value={ledger.closing} currency={ledger.currency} size="1.38rem" />
              </span>
            </li>
          ))}
        </ul>
      ) : null}

      {plan.current ? (
        <div className="mt-4">
          <div className="flex justify-between text-xs text-white/80">
            <span>
              مضى {plan.elapsed} من {plan.daysInMonth} يوماً
            </span>
            <span>{progress}%</span>
          </div>
          <div
            className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/18"
            role="progressbar"
            aria-label="تقدم الشهر"
            aria-valuenow={progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="fill-in h-full rounded-full bg-white/75" style={{ width: `${progress}%` }} />
          </div>
        </div>
      ) : null}

      {totals.owedToMe > 0 || totals.iOwe > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2 text-xs font-bold">
          {totals.iOwe > 0 ? (
            <span className="rounded-full border border-borrowed/60 bg-black/25 px-3 py-1 text-orange-100">
              عليك <Money value={totals.iOwe} currency={BASE_CURRENCY} className="align-bottom" />
            </span>
          ) : null}
          {totals.owedToMe > 0 ? (
            <span className="rounded-full border border-lent/60 bg-black/25 px-3 py-1 text-sky-100">
              لك <Money value={totals.owedToMe} currency={BASE_CURRENCY} className="align-bottom" />
            </span>
          ) : null}
        </div>
      ) : null}

      {/* إضافة عملية متاحة دائماً من زر التنقل، فهنا الإجراءات الأخرى في صف واحد */}
      <div className="mt-auto grid grid-cols-4 gap-2.5 pt-5">
        <Action icon={Mic} label="صوتي" onClick={sheets.openVoice} />
        <Action icon={Banknote} label="الراتب" onClick={() => sheets.openSalary(view.recordedSalary)} />
        <Action icon={Handshake} label="دين" onClick={() => sheets.openDebt()} />
        <Link to="/money" className={ACTION}>
          <Wallet size={24} aria-hidden="true" />
          أموالي
        </Link>
      </div>
    </section>
  );
}

const ACTION =
  'press grid justify-items-center gap-1.5 rounded-[18px] bg-white/14 px-1 py-3 text-center text-[0.8rem] font-semibold leading-tight text-white hover:bg-white/20';

function Action({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className={ACTION}>
      <Icon size={24} aria-hidden="true" />
      {label}
    </button>
  );
}
