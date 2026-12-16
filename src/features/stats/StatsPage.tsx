import { useState } from 'react';
import { Bar, CartesianGrid, Cell, ComposedChart, Legend, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { MonthBar } from '../../components/layout/MonthBar';
import { Card, CardHead, Money, ProgressBar, StatusPill } from '../../components/ui';
import { toneForState } from '../../components/ui/tones';
import { useFinance } from '../../finance/FinanceProvider';
import {
  BASE_CURRENCY,
  adviceFor,
  compareCategories,
  formatMoney,
  isActiveLedger,
  toBase,
  type AlertLevel,
  type CategoryTotal,
  type ItemState,
} from '../../lib/finance';
import { monthLabel } from '../../lib/format';
import type { CurrencyHistory, FinanceView } from '../../lib/view';
import type { Transaction } from '../../types';

const PALETTE = ['#34d399', '#38bdf8', '#fbbf24', '#fb923c', '#fb7185', '#a7f3d0', '#7dd3fc', '#fde68a'];
const AXIS = { fill: '#92bcac', fontSize: 12 };
const TOOLTIP_STYLE = {
  background: '#06342a',
  border: '1px solid rgba(255,255,255,0.12)',
  borderRadius: 12,
  color: '#ecfdf5',
  fontSize: 13,
};

const STATE_LABEL: Record<ItemState, string> = {
  none: 'بلا مخصص',
  ok: 'ضمن الحد',
  warn: 'اقتربت',
  danger: 'قريب من الحد',
  over: 'تجاوزت',
};

const ALERT_STYLE: Record<AlertLevel, string> = {
  danger: 'border-over/30 bg-over/10',
  warn: 'border-savings/30 bg-savings/10',
  info: 'border-lent/30 bg-lent/10',
  ok: 'border-brand-400/30 bg-brand-400/10',
};

/** الإحصاءات: بنود الخطة، والتوزيع، والتصنيفات، والاتجاه، والمقارنة بالشهر السابق، والمقتنيات */
export function StatsPage() {
  const { view, transactions } = useFinance();
  /** العملة المعروضة في متابعة الأشهر والمقارنة. الليرة افتراضياً */
  const [currency, setCurrency] = useState<string>(BASE_CURRENCY);
  const selected = view.history.find((item) => item.currency === currency) ?? view.history[0];

  return (
    <div className="grid gap-5">
      <MonthBar />

      {view.alerts.length > 0 ? (
        <section className="grid gap-2 md:grid-cols-2" aria-label="التنبيهات">
          {view.alerts.map((alert, index) => (
            <div key={`${alert.title}-${index}`} className={`rounded-2xl border p-4 ${ALERT_STYLE[alert.level]}`}>
              <p className="font-semibold">{alert.title}</p>
              <p className="mt-0.5 text-sm text-ink-2">{alert.text}</p>
            </div>
          ))}
        </section>
      ) : null}

      <PlanUsageSection view={view} />

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHead title="توزيع الدخل" hint="كيف توزّعت أموال الشهر" />
          <AllocationBar view={view} />
        </Card>
        <Card>
          <CardHead title="نصائح" hint="مبنية على أرقام هذا الشهر" />
          {adviceFor(view.stats).length === 0 ? (
            <p className="text-sm text-subtle">سجّل الدخل والمصاريف لتظهر النصائح.</p>
          ) : (
            <ul className="grid gap-2.5 text-sm leading-relaxed text-ink-2">
              {adviceFor(view.stats).map((tip) => (
                <li key={tip} className="rounded-xl bg-black/20 px-3.5 py-2.5">
                  {tip}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <CardHead title="المصاريف حسب التصنيف" hint="أكبر ثمانية تصنيفات، لكل عملة على حدة" />
        {view.breakdown.filter((group) => group.categories.length > 0).length === 0 ? (
          <p className="py-10 text-center text-sm text-subtle">لا توجد مصاريف في هذا الشهر بعد.</p>
        ) : (
          <div className="grid gap-8">
            {view.breakdown
              .filter((group) => group.categories.length > 0)
              .map((group) => (
                <div key={group.currency} className="grid gap-4">
                  <p className="text-sm font-semibold text-ink-2">{group.currency}</p>
                  <CategoryDonut categories={group.categories} currency={group.currency} />
                </div>
              ))}
          </div>
        )}
      </Card>

      <CurrencyPicker options={view.history.map((item) => item.currency)} value={currency} onChange={setCurrency} />

      <Card>
        <CardHead title="متابعة الأشهر" hint="الدخل والمصاريف والمدخرات، والمتبقي بنهاية كل شهر يُرحَّل إلى الذي بعده" />
        {selected ? <HistorySection history={selected} /> : null}
      </Card>

      <Card>
        <CardHead title="مقارنة بالشهر السابق" hint={`أكبر التصنيفات وفرق كل واحد بـ${currency}`} />
        <CompareTable transactions={transactions} currency={currency} month={view.month} prevKey={view.prevKey} />
      </Card>

      <Card>
        <CardHead title="المقتنيات" hint="ما ادخرته بالعملات الأخرى" />
        <Holdings view={view} />
      </Card>
    </div>
  );
}

function PlanUsageSection({ view }: { view: FinanceView }) {
  if (view.budget <= 0) {
    return (
      <Card>
        <p className="text-sm text-subtle">سجّل الراتب ليظهر توزيعه على البنود وما صُرف من كل بند.</p>
      </Card>
    );
  }

  return (
    <section className="grid gap-4 lg:grid-cols-3" aria-label="صرف بنود الخطة">
      {view.usage.groups.map((group) => {
        const items = view.usage.items.filter((item) => item.group === group.key);
        return (
          <Card key={group.key}>
            <CardHead
              title={group.label}
              hint={`مخصص ${formatMoney(group.amount)} ل.س`}
              action={<StatusPill tone={toneForState(group.state)}>{STATE_LABEL[group.state]}</StatusPill>}
            />
            <ProgressBar value={group.usedPct ?? 0} tone={toneForState(group.state)} label={`صرف ${group.label}`} className="mb-4" />
            <ul className="grid gap-3.5">
              {items.map((item) => (
                <li key={item.key} className="grid gap-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-medium">
                      {item.key} <span className="text-xs text-subtle">{item.pct}%</span>
                    </span>
                    <span className="num text-xs text-ink-2">
                      {formatMoney(item.spent)} / {formatMoney(item.amount)}
                    </span>
                  </div>
                  <ProgressBar value={item.usedPct ?? 0} tone={toneForState(item.state)} label={item.key} />
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
      {view.usage.unplanned > 0 ? (
        <p className="text-xs text-subtle lg:col-span-3">
          مصاريف خارج الخطة هذا الشهر: <Money value={view.usage.unplanned} currency={BASE_CURRENCY} className="text-ink-2" />
        </p>
      ) : null}
    </section>
  );
}

function AllocationBar({ view }: { view: FinanceView }) {
  const alloc = view.allocation;
  if (!alloc) return <p className="text-sm text-subtle">سجّل دخل الشهر لتظهر نسب التوزيع.</p>;

  const segments = [
    { label: 'مصاريف', pct: alloc.spentPct, value: view.stats.expense, bar: 'bg-expense', text: 'text-expense' },
    { label: 'مدخرات', pct: alloc.savedPct, value: view.stats.saved, bar: 'bg-savings', text: 'text-savings' },
    { label: 'متبقٍ', pct: alloc.restPct, value: view.stats.remaining, bar: 'bg-brand-400', text: 'text-brand-200' },
  ];

  return (
    <div className="grid gap-5">
      <div className="flex h-4 overflow-hidden rounded-full bg-black/35" role="img" aria-label="توزيع الدخل">
        {segments.map((s) => (
          <div key={s.label} className={`${s.bar} transition-[width] duration-500`} style={{ width: `${s.pct}%` }} />
        ))}
      </div>
      <ul className="grid gap-3 sm:grid-cols-3">
        {segments.map((s) => (
          <li key={s.label} className="rounded-2xl bg-black/20 p-3.5">
            <p className="text-xs text-subtle">{s.label}</p>
            <p className={`mt-1 text-lg font-bold ${s.text}`}>{Math.round(s.pct)}%</p>
            <p className="mt-0.5 text-xs text-ink-2">
              <Money value={s.value} currency={BASE_CURRENCY} />
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** توزيع مصاريف عملة واحدة على تصنيفاتها، بقيمها بتلك العملة */
function CategoryDonut({ categories, currency }: { categories: CategoryTotal[]; currency: string }) {
  const top = categories.slice(0, 8);
  if (top.length === 0) return <p className="py-10 text-center text-sm text-subtle">لا توجد مصاريف في هذا الشهر بعد.</p>;

  const total = top.reduce((sum, c) => sum + c.amount, 0);

  return (
    <div className="grid items-center gap-6 md:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
      <div className="relative h-64">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={top}
              dataKey="amount"
              nameKey="name"
              innerRadius="62%"
              outerRadius="92%"
              paddingAngle={2}
              stroke="none"
              isAnimationActive={false}
            >
              {top.map((c, i) => (
                <Cell key={c.name} fill={PALETTE[i % PALETTE.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(value) => `${formatMoney(Number(value))} ${currency}`} contentStyle={TOOLTIP_STYLE} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="text-xs text-subtle">الإجمالي</p>
            <p className="num text-lg font-bold">
              {formatMoney(total)} <small className="text-[0.72em] font-medium text-muted">{currency}</small>
            </p>
          </div>
        </div>
      </div>

      <ul className="grid gap-2.5">
        {top.map((c, i) => (
          <li key={c.name} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} aria-hidden="true" />
              <span className="truncate">{c.name}</span>
            </span>
            <span className="num shrink-0 text-ink-2">
              {formatMoney(c.amount)} <span className="text-muted">({Math.round(c.pct)}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function shortMonth(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return new Intl.DateTimeFormat('ar', { month: 'short' }).format(new Date(y, m - 1, 1));
}

/** اختيار العملة، ويظهر فقط إن وُجدت أكثر من عملة */
function CurrencyPicker({ options, value, onChange }: { options: string[]; value: string; onChange: (currency: string) => void }) {
  if (options.length < 2) return null;
  return (
    <div role="group" aria-label="اختيار العملة" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      {options.map((currency) => (
        <button key={currency} type="button" className="chip shrink-0" aria-pressed={currency === value} onClick={() => onChange(currency)}>
          {currency}
        </button>
      ))}
    </div>
  );
}

/** متابعة عملة عبر اثني عشر شهراً: رسم للحركة مع خط الرصيد، وجدول يُظهر المرحّل والمتبقي لكل شهر */
function HistorySection({ history }: { history: CurrencyHistory }) {
  const { currency, months } = history;
  const data = months.map((ledger) => ({
    name: shortMonth(ledger.key),
    income: ledger.income,
    expense: ledger.expense,
    saved: ledger.savingsIn - ledger.savingsOut,
    closing: ledger.closing,
  }));
  const hasData = months.some(isActiveLedger);
  if (!hasData) return <p className="py-10 text-center text-sm text-subtle">لا توجد بيانات كافية بعد.</p>;

  return (
    <div className="grid gap-6">
      <p className="text-xs text-subtle">كل الأرقام بـ{currency}، ولا تُدمج مع عملة أخرى.</p>

      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
            <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} />
            <YAxis
              tick={AXIS}
              axisLine={false}
              tickLine={false}
              width={64}
              tickFormatter={(v) => new Intl.NumberFormat('en', { notation: 'compact' }).format(Number(v))}
            />
            <Tooltip
              formatter={(value) => `${formatMoney(Number(value))} ${currency}`}
              contentStyle={TOOLTIP_STYLE}
              cursor={{ fill: 'rgba(255,255,255,0.04)' }}
            />
            <Legend wrapperStyle={{ color: '#c3e6da', fontSize: 12 }} />
            <Bar dataKey="income" name="الدخل" fill="#34d399" radius={[6, 6, 0, 0]} />
            <Bar dataKey="expense" name="المصاريف" fill="#fb7185" radius={[6, 6, 0, 0]} />
            <Bar dataKey="saved" name="المدخرات" fill="#fbbf24" radius={[6, 6, 0, 0]} />
            <Line dataKey="closing" name="المتبقي بنهاية الشهر" type="monotone" stroke="#7dd3fc" strokeWidth={2.5} dot={{ r: 3 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <thead>
            <tr className="text-xs text-subtle">
              <th scope="col" className="pb-2 text-start font-medium">الشهر</th>
              <th scope="col" className="pb-2 text-end font-medium">المرحّل</th>
              <th scope="col" className="pb-2 text-end font-medium">الدخل</th>
              <th scope="col" className="pb-2 text-end font-medium">المصاريف</th>
              <th scope="col" className="pb-2 text-end font-medium">المدخرات</th>
              <th scope="col" className="pb-2 text-end font-medium">المتبقي بنهايته</th>
            </tr>
          </thead>
          <tbody>
            {[...months].reverse().map((ledger) => (
              <tr key={ledger.key} className="border-t border-white/8">
                <td className="py-2.5 font-medium">{monthLabel(ledger.key)}</td>
                <td className="num py-2.5 text-end text-ink-2">{formatMoney(ledger.opening)}</td>
                <td className="num py-2.5 text-end text-income">{formatMoney(ledger.income)}</td>
                <td className="num py-2.5 text-end text-expense">{formatMoney(ledger.expense)}</td>
                <td className="num py-2.5 text-end text-savings">{formatMoney(ledger.savingsIn - ledger.savingsOut)}</td>
                <td className={`num py-2.5 text-end font-semibold ${ledger.closing < 0 ? 'text-over' : 'text-brand-200'}`}>
                  {formatMoney(ledger.closing)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** مقارنة تصنيفات المصاريف بين الشهر وسابقه، بعملة واحدة وبقيمها الأصلية */
function CompareTable({
  transactions,
  currency,
  month,
  prevKey,
}: {
  transactions: Transaction[];
  currency: string;
  month: string;
  prevKey: string;
}) {
  const rows = compareCategories(transactions, month, prevKey, currency, 8);
  if (rows.length === 0) return <p className="py-8 text-center text-sm text-subtle">لا توجد مصاريف للمقارنة.</p>;

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[32rem] text-sm">
        <thead>
          <tr className="text-xs text-subtle">
            <th scope="col" className="pb-2 text-start font-medium">التصنيف</th>
            <th scope="col" className="pb-2 text-end font-medium">الشهر السابق</th>
            <th scope="col" className="pb-2 text-end font-medium">هذا الشهر</th>
            <th scope="col" className="pb-2 text-end font-medium">الفرق</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const tone = row.diff > 0 ? 'text-rose-300' : row.diff < 0 ? 'text-brand-300' : 'text-muted';
            const arrow = row.diff > 0 ? '▲' : row.diff < 0 ? '▼' : '•';
            return (
              <tr key={row.name} className="border-t border-white/8">
                <td className="py-2.5 font-medium">{row.name}</td>
                <td className="num py-2.5 text-end text-ink-2">{formatMoney(row.previous)}</td>
                <td className="num py-2.5 text-end">{formatMoney(row.current)}</td>
                <td className={`num py-2.5 text-end font-semibold ${tone}`} dir="ltr">
                  {row.pct === null ? '—' : `${arrow} ${formatMoney(Math.abs(row.diff))}`}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Holdings({ view }: { view: FinanceView }) {
  const entries = Object.entries(view.holdings);
  if (entries.length === 0) {
    return <p className="py-6 text-center text-sm text-subtle">عند تصريف مبلغ ادخار إلى عملة أخرى تظهر مقتنياتك هنا.</p>;
  }

  return (
    <div className="grid gap-4">
      <ul className="grid gap-2.5 sm:grid-cols-2">
        {entries.map(([currency, amount]) => {
          const value = toBase(amount, currency, view.settings.fxRate);
          return (
            <li key={currency} className="flex items-center justify-between gap-3 rounded-2xl bg-black/20 p-4">
              <span className="font-semibold">{currency}</span>
              <span className="text-end">
                <span className="num block font-bold">{formatMoney(amount)}</span>
                {value !== null ? (
                  <span className="num text-xs text-subtle">≈ {formatMoney(value)} ل.س</span>
                ) : (
                  <span className="text-xs text-subtle">غير مُقيَّم</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-ink-2">
        إجمالي المقتنيات المُقيَّمة: <Money value={view.holdingsTotal} currency={BASE_CURRENCY} />
      </p>
    </div>
  );
}
