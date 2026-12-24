import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Button, Card, EmptyState, FitMoney, Money, ProgressBar, Segmented, StatBox, StatusPill, type Tone } from '../../components/ui';
import { useFinance } from '../../finance/FinanceProvider';
import { cx } from '../../lib/cx';
import { BASE_CURRENCY } from '../../lib/finance';
import { shortDate } from '../../lib/format';
import { debtTotals, debtTotalsByCurrency, type DebtView } from '../../lib/view';
import type { DebtDirection } from '../../types';
import { useSheets } from '../sheets/SheetsProvider';

const DIRECTIONS: ReadonlyArray<{ value: DebtDirection; label: string }> = [
  { value: 'lent', label: 'مستحق لي' },
  { value: 'borrowed', label: 'مستحق عليّ' },
];

/** حالة الاستحقاق كنص ولون، مرتبة من المتأخر إلى غير المحدد */
export function dueChip(debt: DebtView): { text: string; tone: Tone } {
  if (debt.settled) return { text: 'تم السداد بالكامل', tone: 'ok' };
  if (debt.daysLeft === null) return { text: 'بدون موعد', tone: 'neutral' };
  if (debt.daysLeft < 0) return { text: `متأخر ${-debt.daysLeft} يوم`, tone: 'over' };
  if (debt.daysLeft === 0) return { text: 'يستحق اليوم', tone: 'danger' };
  if (debt.daysLeft <= 7) return { text: `يستحق خلال ${debt.daysLeft} يوم`, tone: 'warn' };
  return { text: `متبقٍ ${debt.daysLeft} يوم`, tone: 'neutral' };
}

/** الديون المفتوحة أولاً، ثم الأقرب استحقاقاً، ثم الأسماء */
function compareDebts(a: DebtView, b: DebtView): number {
  if (a.settled !== b.settled) return a.settled ? 1 : -1;
  const aDays = a.daysLeft ?? Number.POSITIVE_INFINITY;
  const bDays = b.daysLeft ?? Number.POSITIVE_INFINITY;
  if (aDays !== bDays) return aDays - bDays;
  return a.person.localeCompare(b.person, 'ar');
}

export function DebtsPage() {
  const { view } = useFinance();
  const sheets = useSheets();
  const [direction, setDirection] = useState<DebtDirection>('lent');

  // كل مجموع يظهر بعملته الأصلية، والمعادل بالليرة تقدير بسعر الإعدادات
  const totals = debtTotals(view.debts);
  const byCurrency = debtTotalsByCurrency(view.debts);
  const list = useMemo(
    () => view.debts.filter((d) => d.direction === direction).sort(compareDebts),
    [view.debts, direction],
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3.5 lg:gap-4">
      <PageHeader
        title="الديون"
        hint="ما لك عند الآخرين وما عليك لهم، والسدادات حتى الآن"
        action={
          <Button size="sm" className="shrink-0" onClick={() => sheets.openDebt()}>
            <Plus size={16} aria-hidden="true" />
            دين جديد
          </Button>
        }
      />

      <section className="grid grid-cols-3 gap-2 lg:gap-4" aria-label="ملخص الديون">
        <SummaryCell
          label="مستحق لي"
          rows={byCurrency.map((row) => ({ currency: row.currency, value: row.owedToMe }))}
          estimate={totals.owedToMe}
          tone="text-lent"
        />
        <SummaryCell
          label="مستحق عليّ"
          rows={byCurrency.map((row) => ({ currency: row.currency, value: row.iOwe }))}
          estimate={totals.iOwe}
          tone="text-borrowed"
        />
        <SummaryCell
          label="الصافي"
          rows={byCurrency.map((row) => ({ currency: row.currency, value: row.net }))}
          estimate={totals.net}
          tone={totals.net >= 0 ? 'text-brand-200' : 'text-rose-300'}
          signed
        />
      </section>

      <Segmented label="نوع الدين" value={direction} options={DIRECTIONS} onChange={setDirection} className="md:w-96" />

      {list.length === 0 ? (
        <Card>
          <EmptyState message={direction === 'lent' ? 'لا توجد ديون مستحقة لك.' : 'لا توجد ديون مستحقة عليك.'} />
        </Card>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2 lg:gap-4 2xl:grid-cols-3">
          {list.map((debt) => (
            <DebtCard key={debt.id} debt={debt} onSettle={() => sheets.openSettle(debt)} onEdit={() => sheets.openDebt(debt)} />
          ))}
        </div>
      )}
    </div>
  );
}

/** خانة ملخص: سطر لكل عملة بقيمتها الأصلية، وتحته المعادل التقديري بالليرة */
function SummaryCell({
  label,
  rows,
  estimate,
  tone,
  signed = false,
}: {
  label: string;
  rows: ReadonlyArray<{ currency: string; value: number }>;
  estimate: number;
  tone: string;
  signed?: boolean;
}) {
  const visible = rows.filter((row) => row.value !== 0);
  if (visible.length === 0) visible.push({ currency: BASE_CURRENCY, value: 0 });
  return (
    <div className="card min-w-0 p-3 lg:p-[18px]">
      <p className="flex items-center gap-1.5 text-[0.78rem] font-semibold text-muted">
        <span className={cx('size-2 shrink-0 rounded-full bg-current', tone)} aria-hidden="true" />
        <span className="truncate">{label}</span>
      </p>
      <div className={cx('mt-2 grid gap-0.5 font-bold leading-snug', tone)}>
        {visible.map((row) => (
          <FitMoney key={row.currency} value={row.value} currency={row.currency} signed={signed} size="1.15rem" />
        ))}
      </div>
      <div className="mt-1 flex items-center gap-1 text-xs text-subtle">
        ≈
        <span className="min-w-0 flex-1">
          <FitMoney value={estimate} currency={BASE_CURRENCY} signed={signed} size="0.75rem" />
        </span>
        <span className="hidden sm:inline">تقديراً</span>
      </div>
    </div>
  );
}

function DebtCard({ debt, onSettle, onEdit }: { debt: DebtView; onSettle: () => void; onEdit: () => void }) {
  const chip = dueChip(debt);
  const isForeign = debt.currency !== BASE_CURRENCY;

  return (
    <article className="card flex flex-col gap-3.5 p-[18px]">
      <header className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-bold leading-snug">{debt.person}</h2>
          {debt.note ? <p className="truncate text-xs text-subtle">{debt.note}</p> : null}
        </div>
        <StatusPill tone={chip.tone}>{chip.text}</StatusPill>
      </header>

      <div className="grid grid-cols-2 gap-2.5">
        <StatBox label="الأصل" value={debt.amount} currency={debt.currency} />
        <StatBox
          label="المتبقي"
          value={debt.remaining}
          currency={debt.currency}
          note={
            isForeign ? (
              <>
                ≈ <Money value={debt.remainingBase} currency={BASE_CURRENCY} className="align-bottom" />
              </>
            ) : null
          }
        />
      </div>

      <div>
        <ProgressBar value={debt.pct} tone={debt.settled ? 'ok' : 'brand'} label={`نسبة سداد ${debt.person}`} />
        <p className="mt-2 text-xs text-subtle">
          تم سداد <Money value={debt.paid} currency={debt.currency} className="align-bottom text-ink-2" />
          {debt.dueDate ? ` · الاستحقاق ${shortDate(debt.dueDate)}` : ' · بدون موعد محدد'}
        </p>
      </div>

      <div className="mt-auto flex gap-2.5">
        <Button block onClick={onSettle} disabled={debt.settled}>
          {debt.settled ? 'مسدَّد بالكامل' : 'تسجيل سداد'}
        </Button>
        <Button variant="ghost" onClick={onEdit}>
          تعديل
        </Button>
      </div>
    </article>
  );
}
