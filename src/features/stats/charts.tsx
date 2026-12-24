import type { ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { FitMoney } from '../../components/ui';
import { chartCategories } from '../../lib/chartCategories';
import { cx } from '../../lib/cx';
import { formatMoney, type CashLedger, type CategoryTotal } from '../../lib/finance';
import { axisMonth, monthLabel } from '../../lib/format';

// ألوان الرسوم من هوية تطبيق الموبايل. الترتيب مقصود: لا يتجاور لونان يصعب تمييزهما على من عنده عمى ألوان.
const DONUT = ['#34d399', '#38bdf8', '#fbbf24', '#fb7185', '#a7f3d0', '#fb923c', '#7dd3fc', '#fde68a'];
const REST = '#8ca69e';
const sliceColor = (index: number) => DONUT[index] ?? REST;

const FLOWS = [
  { key: 'income', label: 'الدخل', color: '#34d399' },
  { key: 'saved', label: 'المدخرات', color: '#fbbf24' },
  { key: 'expense', label: 'المصاريف', color: '#fb7185' },
] as const;
const CLOSING = { label: 'المتبقي بنهاية الشهر', color: '#7dd3fc' };

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const TICK = { fill: 'var(--color-subtle)', fontSize: 12 };
const X_AXIS = { dataKey: 'key', tick: TICK, tickFormatter: axisMonth, axisLine: false, tickLine: false, minTickGap: 6 } as const;
const Y_AXIS = { tick: TICK, tickFormatter: (value: number) => compact.format(value), axisLine: false, tickLine: false, width: 46 } as const;
const GRID = <CartesianGrid stroke="var(--color-line-soft)" vertical={false} />;
const MARGIN = { top: 8, right: 4, bottom: 0, left: 0 };

/** الرسم نفسه من اليسار إلى اليمين كما في تطبيق الموبايل: الأقدم يساراً والأحدث يميناً */
function Plot({ label, className, children }: { label: string; className: string; children: ReactNode }) {
  return (
    <div dir="ltr" role="img" aria-label={label} className={className}>
      <ResponsiveContainer width="100%" height="100%">
        {children}
      </ResponsiveContainer>
    </div>
  );
}

function Swatch({ color, line = false }: { color: string; line?: boolean }) {
  return (
    <span
      className={cx('shrink-0', line ? 'h-0.5 w-3.5 rounded-full' : 'size-2.5 rounded-[3px]')}
      style={{ background: color }}
      aria-hidden="true"
    />
  );
}

function TooltipBox({ title, rows }: { title?: string; rows: ReadonlyArray<{ label: string; value: string; color: string }> }) {
  return (
    <div dir="rtl" className="grid gap-1 rounded-xl border border-line bg-raised px-3 py-2 text-xs shadow-[0_8px_20px_rgb(0_0_0/0.4)]">
      {title ? <p className="font-bold text-ink">{title}</p> : null}
      {rows.map((row) => (
        <p key={row.label} className="flex items-center gap-2 text-ink-2">
          <Swatch color={row.color} />
          {row.label}
          <span className="num ms-auto ps-3 font-semibold text-ink" dir="ltr">
            {row.value}
          </span>
        </p>
      ))}
    </div>
  );
}

/** حركة اثني عشر شهراً بعملة واحدة: الدخل والمدخرات والمصاريف */
export function FlowChart({ months, currency }: { months: readonly CashLedger[]; currency: string }) {
  const data = months.map((ledger) => ({
    key: ledger.key,
    income: ledger.income,
    expense: ledger.expense,
    saved: ledger.savingsIn - ledger.savingsOut,
  }));
  const hasNegative = data.some((month) => month.saved < 0);

  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
        {FLOWS.map((flow) => (
          <span key={flow.key} className="flex items-center gap-1.5">
            <Swatch color={flow.color} />
            {flow.label}
          </span>
        ))}
      </figcaption>
      <Plot label={`الدخل والمدخرات والمصاريف لاثني عشر شهراً بـ${currency}. الأرقام في الجدول أدناه`} className="h-56 lg:h-64">
        <BarChart data={data} margin={MARGIN} barGap={2} barCategoryGap="16%">
          {GRID}
          <XAxis {...X_AXIS} />
          <YAxis {...Y_AXIS} />
          {hasNegative ? <ReferenceLine y={0} stroke="var(--color-line)" /> : null}
          <Tooltip
            cursor={{ fill: 'rgb(255 255 255 / 0.05)' }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const month = active ? (payload?.[0]?.payload as (typeof data)[number] | undefined) : undefined;
              if (!month) return null;
              return (
                <TooltipBox
                  title={monthLabel(month.key)}
                  rows={FLOWS.map((flow) => ({ label: flow.label, color: flow.color, value: formatMoney(month[flow.key]) }))}
                />
              );
            }}
          />
          {FLOWS.map((flow) => (
            <Bar key={flow.key} dataKey={flow.key} fill={flow.color} radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
          ))}
        </BarChart>
      </Plot>
    </figure>
  );
}

/** المتبقي بنهاية كل شهر، وهو ما يُرحَّل إلى الشهر الذي بعده */
export function ClosingChart({ months, currency }: { months: readonly CashLedger[]; currency: string }) {
  return (
    <figure className="min-w-0">
      <figcaption className="mb-2 flex items-center gap-1.5 text-xs text-ink-2">
        <Swatch color={CLOSING.color} line />
        {CLOSING.label}
      </figcaption>
      <Plot label={`المتبقي بنهاية كل شهر بـ${currency}. الأرقام في الجدول أدناه`} className="h-44 lg:h-64">
        <LineChart data={[...months]} margin={{ ...MARGIN, right: 12 }}>
          {GRID}
          <XAxis {...X_AXIS} />
          <YAxis {...Y_AXIS} />
          {months.some((month) => month.closing < 0) ? <ReferenceLine y={0} stroke="var(--color-line)" /> : null}
          <Tooltip
            cursor={{ stroke: 'rgb(255 255 255 / 0.25)' }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const month = active ? (payload?.[0]?.payload as CashLedger | undefined) : undefined;
              if (!month) return null;
              return (
                <TooltipBox
                  title={monthLabel(month.key)}
                  rows={[{ label: 'المتبقي', color: CLOSING.color, value: formatMoney(month.closing) }]}
                />
              );
            }}
          />
          <Line
            dataKey="closing"
            type="monotone"
            stroke={CLOSING.color}
            strokeWidth={2}
            dot={{ r: 4, fill: CLOSING.color, stroke: 'var(--color-surface)', strokeWidth: 2 }}
            activeDot={{ r: 6, fill: CLOSING.color, stroke: 'var(--color-surface)', strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </Plot>
    </figure>
  );
}

/** توزيع مصاريف عملة واحدة على تصنيفاتها، وبجانب الحلقة قائمة بقيمها ونسبها */
export function CategoryDonut({ categories, currency }: { categories: readonly CategoryTotal[]; currency: string }) {
  const slices = chartCategories(categories);
  const total = slices.reduce((sum, slice) => sum + slice.amount, 0);

  return (
    <div className="grid items-center gap-4 md:grid-cols-[240px_minmax(0,1fr)] md:gap-8">
      <div className="relative mx-auto w-[220px]">
        <Plot label={`مصاريف ${currency} حسب التصنيف. القيم في القائمة المجاورة`} className="h-[220px]">
          <PieChart>
            <Pie
              data={slices}
              dataKey="amount"
              nameKey="name"
              innerRadius={72}
              outerRadius={106}
              startAngle={90}
              endAngle={-270}
              stroke="var(--color-surface)"
              strokeWidth={2}
              isAnimationActive={false}
            >
              {slices.map((slice, index) => (
                <Cell key={slice.name} fill={sliceColor(index)} />
              ))}
            </Pie>
            <Tooltip
              isAnimationActive={false}
              content={({ active, payload }) => {
                const name = active ? payload?.[0]?.name : undefined;
                const index = slices.findIndex((slice) => slice.name === name);
                if (index < 0) return null;
                const slice = slices[index];
                return (
                  <TooltipBox
                    rows={[{ label: slice.name, color: sliceColor(index), value: `${formatMoney(slice.amount)} (${Math.round(slice.pct)}%)` }]}
                  />
                );
              }}
            />
          </PieChart>
        </Plot>
        <div className="pointer-events-none absolute inset-0 grid place-content-center justify-items-center text-center">
          <p className="text-xs text-subtle">الإجمالي</p>
          <div className="w-[124px] font-bold">
            <FitMoney value={total} currency={currency} size="1rem" />
          </div>
        </div>
      </div>

      <ul className="grid gap-2 text-[0.84rem]">
        {slices.map((slice, index) => (
          <li key={slice.name} className="flex items-center gap-2.5">
            <Swatch color={sliceColor(index)} />
            <span className="min-w-0 flex-1 truncate">{slice.name}</span>
            <span className="num shrink-0 text-ink-2" dir="ltr">
              {formatMoney(slice.amount)} <span className="text-muted">({Math.round(slice.pct)}%)</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
