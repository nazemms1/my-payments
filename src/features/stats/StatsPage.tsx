import { useState } from 'react';
import { MonthBar } from '../../components/layout/MonthBar';
import { AlertTile, Card, CardHead, Chips, EmptyState, FitMoney, Money, ProgressBar, StatusPill } from '../../components/ui';
import { toneForState } from '../../components/ui/tones';
import { useFinance } from '../../finance/FinanceProvider';
import { cx } from '../../lib/cx';
import {
  BASE_CURRENCY,
  adviceFor,
  compareCategories,
  formatMoney,
  isActiveLedger,
  toBase,
  type CashLedger,
  type ItemState,
} from '../../lib/finance';
import { monthLabel } from '../../lib/format';
import type { CurrencyHistory, FinanceView } from '../../lib/view';
import { CategoryDonut, ClosingChart, FlowChart } from './charts';

const STATE_LABEL: Record<ItemState, string> = {
  none: 'بلا مخصص',
  ok: 'ضمن الحد',
  warn: 'اقتربت',
  danger: 'قريب من الحد',
  over: 'تجاوزت',
};

/** الإحصاءات بترتيب تطبيق الموبايل: التنبيهات، وبنود الخطة، والتوزيع، والتصنيفات، والأشهر، والمقارنة، والمقتنيات */
export function StatsPage() {
  const { view } = useFinance();
  /** العملة المعروضة في متابعة الأشهر والمقارنة. الليرة افتراضياً */
  const [picked, setPicked] = useState<string>(BASE_CURRENCY);
  const history = view.history.find((item) => item.currency === picked) ?? view.history[0];
  const currency = history?.currency ?? BASE_CURRENCY;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3.5 lg:gap-4">
      <MonthBar />

      {view.alerts.length > 0 ? (
        <section className="grid gap-2 md:grid-cols-2 lg:gap-3" aria-label="التنبيهات">
          {view.alerts.map((alert, index) => (
            <AlertTile key={`${alert.title}-${index}`} alert={alert} />
          ))}
        </section>
      ) : null}

      <PlanUsage view={view} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3.5 lg:grid-cols-2 lg:gap-4">
        <AllocationCard view={view} />
        <AdviceCard view={view} />
      </div>

      <CategoriesCard view={view} />

      {view.history.length > 1 ? (
        <Chips
          label="عملة متابعة الأشهر والمقارنة"
          options={view.history.map((item) => ({ value: item.currency, label: item.currency }))}
          value={currency}
          onChange={setPicked}
          className="-mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0"
        />
      ) : null}

      <Card>
        <CardHead title="متابعة الأشهر" hint="الدخل والمصاريف والمدخرات، والمتبقي بنهاية كل شهر يُرحَّل إلى الذي بعده" />
        {history ? <HistorySection history={history} /> : null}
      </Card>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-3.5 lg:grid-cols-2 lg:gap-4">
        <CompareCard currency={currency} />
        <HoldingsCard view={view} />
      </div>
    </div>
  );
}

/** بطاقة لكل مجموعة في الخطة: مخصصها، وما صُرف من كل بند فيها */
function PlanUsage({ view }: { view: FinanceView }) {
  if (view.budget <= 0) {
    return (
      <Card>
        <p className="text-[0.84rem] text-subtle">سجّل الراتب ليظهر توزيعه على البنود وما صُرف من كل بند.</p>
      </Card>
    );
  }

  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-3.5 lg:grid-cols-3 lg:gap-4" aria-label="صرف بنود الخطة">
      {view.usage.groups.map((group) => (
        <Card key={group.key}>
          <CardHead
            title={group.label}
            hint={`مخصص ${formatMoney(group.amount)} ل.س`}
            action={<StatusPill tone={toneForState(group.state)}>{STATE_LABEL[group.state]}</StatusPill>}
          />
          <ProgressBar value={group.usedPct ?? 0} tone={toneForState(group.state)} label={`صرف ${group.label}`} />
          <ul className="mt-4 grid gap-3">
            {view.usage.items
              .filter((item) => item.group === group.key)
              .map((item) => (
                <li key={item.key}>
                  <div className="flex items-baseline justify-between gap-2 text-[0.84rem]">
                    <span className="font-medium">
                      {item.key} <span className="text-xs text-subtle">{item.pct}%</span>
                    </span>
                    <span className="num shrink-0 text-xs text-ink-2" dir="ltr">
                      {formatMoney(item.spent)} / {formatMoney(item.amount)}
                    </span>
                  </div>
                  <ProgressBar thin className="mt-1.5" value={item.usedPct ?? 0} tone={toneForState(item.state)} label={item.key} />
                </li>
              ))}
          </ul>
        </Card>
      ))}
      {view.usage.unplanned > 0 ? (
        <p className="px-0.5 text-[0.82rem] text-subtle lg:col-span-3">
          مصاريف خارج الخطة هذا الشهر:{' '}
          <Money value={view.usage.unplanned} currency={BASE_CURRENCY} className="align-bottom font-semibold text-ink-2" />
        </p>
      ) : null}
    </section>
  );
}

function AllocationCard({ view }: { view: FinanceView }) {
  const { allocation, stats } = view;
  const segments = allocation
    ? [
        { label: 'مصاريف', pct: allocation.spentPct, value: stats.expense, bar: 'bg-expense', text: 'text-expense' },
        { label: 'مدخرات', pct: allocation.savedPct, value: stats.saved, bar: 'bg-savings', text: 'text-savings' },
        { label: 'متبقٍ', pct: allocation.restPct, value: stats.remaining, bar: 'bg-brand-400', text: 'text-brand-200' },
      ]
    : [];

  return (
    <Card>
      <CardHead title="توزيع الدخل" hint="كيف توزّعت أموال الشهر" />
      {segments.length === 0 ? (
        <p className="text-[0.84rem] text-subtle">سجّل دخل الشهر لتظهر نسب التوزيع.</p>
      ) : (
        <>
          <div className="flex h-4 gap-0.5 overflow-hidden rounded-full bg-black/35" role="img" aria-label="توزيع الدخل، والنسب في الخانات أدناه">
            {segments.map((segment) =>
              segment.pct > 0 ? (
                <div key={segment.label} className={cx('fill-in', segment.bar)} style={{ width: `${segment.pct}%` }} />
              ) : null,
            )}
          </div>
          <ul className="mt-4 grid grid-cols-3 gap-2">
            {segments.map((segment) => (
              <li key={segment.label} className="min-w-0 rounded-[14px] bg-black/20 p-2.5 sm:p-3">
                <p className="text-xs text-subtle">{segment.label}</p>
                <p className={cx('mt-0.5 text-lg font-bold', segment.text)}>{Math.round(segment.pct)}%</p>
                <div className="text-ink-2">
                  <FitMoney value={segment.value} currency={BASE_CURRENCY} size="0.78rem" />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

function AdviceCard({ view }: { view: FinanceView }) {
  const advice = adviceFor(view.stats);
  return (
    <Card>
      <CardHead title="نصائح" hint="مبنية على أرقام هذا الشهر" />
      {advice.length === 0 ? (
        <p className="text-[0.84rem] text-subtle">سجّل الدخل والمصاريف لتظهر النصائح.</p>
      ) : (
        <ul className="grid gap-2 text-[0.84rem] leading-relaxed text-ink-2">
          {advice.map((tip) => (
            <li key={tip} className="rounded-[14px] bg-black/20 px-3.5 py-2.5">
              {tip}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function CategoriesCard({ view }: { view: FinanceView }) {
  const groups = view.breakdown.filter((group) => group.categories.length > 0);
  return (
    <Card>
      <CardHead title="المصاريف حسب التصنيف" hint="أكبر ثمانية تصنيفات، لكل عملة على حدة" />
      {groups.length === 0 ? (
        <EmptyState message="لا توجد مصاريف في هذا الشهر بعد." />
      ) : (
        <div className={cx('grid grid-cols-[minmax(0,1fr)] gap-7', groups.length > 1 && 'xl:grid-cols-2')}>
          {groups.map((group) => (
            <section key={group.currency} aria-label={`مصاريف ${group.currency}`}>
              <h3 className="mb-2 font-semibold text-ink-2">{group.currency}</h3>
              <CategoryDonut categories={group.categories} currency={group.currency} />
            </section>
          ))}
        </div>
      )}
    </Card>
  );
}

/** متابعة عملة عبر اثني عشر شهراً: رسم للحركة، ورسم للمتبقي، وجدول يُظهر المرحّل والمتبقي لكل شهر */
function HistorySection({ history: { currency, months } }: { history: CurrencyHistory }) {
  if (!months.some(isActiveLedger)) return <EmptyState message="لا توجد بيانات كافية بعد." />;
  return (
    <>
      <p className="mb-3 text-xs text-subtle">كل الأرقام بـ{currency}، ولا تُدمج مع عملة أخرى.</p>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
        <FlowChart months={months} currency={currency} />
        <ClosingChart months={months} currency={currency} />
      </div>
      <HistoryTable months={[...months].reverse()} />
    </>
  );
}

/** الأحدث أولاً. على الجوال يُمرَّر الجدول أفقياً ويبقى اسم الشهر ثابتاً */
function HistoryTable({ months }: { months: CashLedger[] }) {
  return (
    <div className="app-scroll -mx-[18px] mt-5 overflow-x-auto px-[18px] lg:mx-0 lg:px-0">
      <table className="data-table min-w-[35rem]">
        <caption className="sr-only">حركة كل شهر</caption>
        <thead>
          <tr>
            <th scope="col" className="sticky -start-[18px] bg-surface lg:static">
              الشهر
            </th>
            <th scope="col">المرحّل</th>
            <th scope="col">الدخل</th>
            <th scope="col">المصاريف</th>
            <th scope="col">المدخرات</th>
            <th scope="col">المتبقي</th>
          </tr>
        </thead>
        <tbody>
          {months.map((ledger) => (
            <tr key={ledger.key}>
              <th scope="row" className="sticky -start-[18px] bg-surface lg:static">
                {monthLabel(ledger.key)}
              </th>
              <Amount value={ledger.opening} tone="text-ink-2" />
              <Amount value={ledger.income} tone="text-income" />
              <Amount value={ledger.expense} tone="text-expense" />
              <Amount value={ledger.savingsIn - ledger.savingsOut} tone="text-savings" />
              <Amount value={ledger.closing} tone={cx('font-bold', ledger.closing < 0 ? 'text-over' : 'text-brand-200')} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Amount({ value, tone }: { value: number; tone?: string }) {
  return (
    <td className={tone}>
      <span dir="ltr">{formatMoney(value)}</span>
    </td>
  );
}

/** مقارنة تصنيفات المصاريف بين الشهر وسابقه، بعملة واحدة وبقيمها الأصلية */
function CompareCard({ currency }: { currency: string }) {
  const { transactions, view } = useFinance();
  const rows = compareCategories(transactions, view.month, view.prevKey, currency, 8);

  return (
    <Card>
      <CardHead title="مقارنة بالشهر السابق" hint={`أكبر التصنيفات وفرق كل واحد بـ${currency}`} />
      {rows.length === 0 ? (
        <EmptyState message="لا توجد مصاريف للمقارنة." />
      ) : (
        <table className="data-table">
          <caption className="sr-only">مصاريف التصنيفات بـ{currency} بين شهرين</caption>
          <thead>
            <tr>
              <th scope="col">التصنيف</th>
              <th scope="col">السابق</th>
              <th scope="col">هذا الشهر</th>
              <th scope="col">الفرق</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name}>
                <th scope="row">{row.name}</th>
                <Amount value={row.previous} tone="text-ink-2" />
                <Amount value={row.current} />
                <td className={cx('font-semibold', row.diff > 0 ? 'text-rose-300' : row.diff < 0 ? 'text-brand-300' : 'text-muted')}>
                  <span className="whitespace-nowrap" dir="ltr">
                    {row.pct === null ? '—' : `${row.diff > 0 ? '▲' : row.diff < 0 ? '▼' : '•'} ${formatMoney(Math.abs(row.diff))}`}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  );
}

function HoldingsCard({ view }: { view: FinanceView }) {
  const entries = Object.entries(view.holdings);
  return (
    <Card>
      <CardHead title="المقتنيات" hint="ما ادخرته بالعملات الأخرى" />
      {entries.length === 0 ? (
        <EmptyState message="عند تصريف مبلغ ادخار إلى عملة أخرى تظهر مقتنياتك هنا." />
      ) : (
        <>
          <ul className="grid gap-2 sm:grid-cols-2">
            {entries.map(([currency, amount]) => {
              const value = toBase(amount, currency, view.settings.fxRate);
              return (
                <li key={currency} className="flex items-center justify-between gap-3 rounded-[14px] bg-black/20 px-3.5 py-3">
                  <span className="font-semibold">{currency}</span>
                  <span className="text-end leading-snug">
                    <span className="block font-bold">
                      <Money value={amount} />
                    </span>
                    <span className="block text-xs text-subtle">
                      {value === null ? 'غير مُقيَّم' : <span dir="ltr">≈ {formatMoney(value)} ل.س</span>}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-[0.84rem] text-ink-2">
            إجمالي المقتنيات المُقيَّمة:{' '}
            <Money value={view.holdingsTotal} currency={BASE_CURRENCY} className="align-bottom font-semibold" />
          </p>
        </>
      )}
    </Card>
  );
}
