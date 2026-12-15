import { useMemo, useState } from 'react';
import { Button, Card, Money, ProgressBar, Segmented, StatusPill, type Tone } from '../../components/ui';
import { useFinance } from '../../finance/FinanceProvider';
import { BASE_CURRENCY } from '../../lib/finance';
import { shortDate } from '../../lib/format';
import { debtTotals, type DebtView } from '../../lib/view';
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

  const totals = debtTotals(view.debts);
  const list = useMemo(
    () => view.debts.filter((d) => d.direction === direction).sort(compareDebts),
    [view.debts, direction],
  );

  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">الديون</h1>
          <p className="text-sm text-subtle">ما لك عند الآخرين وما عليك لهم، والسدادات حتى الآن</p>
        </div>
        <Button onClick={() => sheets.openDebt()}>دين جديد</Button>
      </header>

      <section className="grid grid-cols-3 gap-3" aria-label="ملخص الديون">
        <SummaryCell label="مستحق لي" value={totals.owedToMe} tone="text-lent" />
        <SummaryCell label="مستحق عليّ" value={totals.iOwe} tone="text-borrowed" />
        <SummaryCell label="الصافي" value={totals.net} tone={totals.net >= 0 ? 'text-brand-200' : 'text-rose-300'} signed />
      </section>

      <Segmented label="نوع الدين" value={direction} options={DIRECTIONS} onChange={setDirection} className="md:w-96" />

      {list.length === 0 ? (
        <Card>
          <p className="py-10 text-center text-sm text-subtle">
            {direction === 'lent' ? 'لا توجد ديون مستحقة لك.' : 'لا توجد ديون مستحقة عليك.'}
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((debt) => (
            <DebtCard key={debt.id} debt={debt} onSettle={() => sheets.openSettle(debt)} onEdit={() => sheets.openDebt(debt)} />
          ))}
        </div>
      )}
    </div>
  );
}

function SummaryCell({ label, value, tone, signed = false }: { label: string; value: number; tone: string; signed?: boolean }) {
  return (
    <div className="glass p-4">
      <p className="text-xs font-medium text-subtle">{label}</p>
      <p className={`mt-1.5 text-lg font-bold sm:text-xl ${tone}`}>
        <Money value={value} signed={signed} />
      </p>
      <p className="mt-0.5 text-[0.7rem] text-subtle">{BASE_CURRENCY}</p>
    </div>
  );
}

function DebtCard({ debt, onSettle, onEdit }: { debt: DebtView; onSettle: () => void; onEdit: () => void }) {
  const chip = dueChip(debt);
  const isForeign = debt.currency !== BASE_CURRENCY;

  return (
    <article className="glass grid gap-4 p-5">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-bold">{debt.person}</h2>
          {debt.note ? <p className="truncate text-xs text-subtle">{debt.note}</p> : null}
        </div>
        <StatusPill tone={chip.tone}>{chip.text}</StatusPill>
      </header>

      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-black/20 p-3">
          <p className="text-xs text-subtle">الأصل</p>
          <p className="mt-1 font-semibold">
            <Money value={debt.amount} currency={debt.currency} />
          </p>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <p className="text-xs text-subtle">المتبقي</p>
          <p className="mt-1 font-semibold text-ink">
            <Money value={debt.remaining} currency={debt.currency} />
          </p>
          {isForeign ? (
            <p className="mt-0.5 text-xs text-subtle">
              ≈ <Money value={debt.remainingBase} currency={BASE_CURRENCY} />
            </p>
          ) : null}
        </div>
      </div>

      <div className="grid gap-2">
        <ProgressBar value={debt.pct} tone={debt.settled ? 'ok' : 'brand'} label={`نسبة سداد ${debt.person}`} />
        <p className="text-xs text-subtle">
          تم سداد <Money value={debt.paid} currency={debt.currency} className="text-ink-2" />
          {debt.dueDate ? ` · الاستحقاق ${shortDate(debt.dueDate)}` : ' · بدون موعد محدد'}
        </p>
      </div>

      <div className="flex gap-2">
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
