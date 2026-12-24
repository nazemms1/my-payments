import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ListFilter, PiggyBank, Plus, Search, X, type LucideIcon } from 'lucide-react';
import { MonthBar } from '../../components/layout/MonthBar';
import { Button, Card, Chips, EmptyState, FitMoney, Sheet, StatBox } from '../../components/ui';
import { useFinance } from '../../finance/FinanceProvider';
import { cx } from '../../lib/cx';
import { BASE_CURRENCY, type CurrencyBreakdown } from '../../lib/finance';
import { itemKey, summarizeItems, type ItemSummary } from '../../lib/items';
import {
  FILTERS,
  countByType,
  currencyOptions,
  filterTransactions,
  groupByDay,
  isFiltering,
  type FilterKey,
  type TransactionCriteria,
} from '../../lib/transactionFilters';
import { useSheets } from '../sheets/SheetsProvider';
import { useOpenEntry } from '../sheets/useOpenEntry';
import { TransactionRow } from './TransactionRow';

const countLabel = (count: number) => `${count} ${count === 1 ? 'عملية' : 'عمليات'}`;

/**
 * عمليات الشهر المعروض: ملخصه لكل عملة، ثم البحث والتصفية، ثم القائمة مجمّعة بالأيام.
 * على الحاسوب يبقى الملخص والتصفية في عمود ثابت بجانب القائمة.
 */
export function TransactionsPage() {
  const { transactions, month, view } = useFinance();
  const { openTransaction } = useSheets();
  const openEntry = useOpenEntry();
  const [type, setType] = useState<FilterKey>('all');
  const [query, setQuery] = useState('');
  const [currency, setCurrency] = useState<string | null>(null);
  const [pickedItem, setPickedItem] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);

  const currencies = useMemo(() => currencyOptions(transactions), [transactions]);
  /** المخصصات من كل الأشهر، والأحدث استخداماً أولاً */
  const items = useMemo(
    () =>
      summarizeItems(transactions, month, view.settings.fxRate).sort((a, b) => b.lastDate.getTime() - a.lastDate.getTime()),
    [transactions, month, view.settings.fxRate],
  );
  // المخصص الذي حُذفت آخر عملياته لا يبقى تصفيةً خفية تُفرغ القائمة
  const activeItem = items.find((item) => itemKey(item.name) === pickedItem);
  const item = activeItem ? pickedItem : null;

  const criteria = useMemo<TransactionCriteria>(
    () => ({ month, type, query, item, currency }),
    [month, type, query, item, currency],
  );
  const counts = useMemo(() => countByType(transactions, { month, item }), [transactions, month, item]);
  const matches = useMemo(() => filterTransactions(transactions, criteria), [transactions, criteria]);
  const groups = useMemo(() => groupByDay(matches, view.today), [matches, view.today]);

  const filtering = isFiltering(criteria);
  const picked = (currency ? 1 : 0) + (item ? 1 : 0);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3.5 lg:grid-cols-12 lg:items-start lg:gap-5">
      <div className="lg:col-span-12">
        <MonthBar />
      </div>

      <aside className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3.5 lg:sticky lg:top-0 lg:col-span-5 xl:col-span-4">
        <section className="card grid grid-cols-3 divide-x divide-line-soft px-1 py-3.5" aria-label="ملخص الشهر لكل عملة">
          <SummaryCell label="الدخل" icon={ArrowDown} tone="text-income" tile="bg-income/15" groups={view.breakdown} pick={(group) => group.income} />
          <SummaryCell label="المصاريف" icon={ArrowUp} tone="text-expense" tile="bg-expense/15" groups={view.breakdown} pick={(group) => group.expense} />
          <SummaryCell label="المدخرات" icon={PiggyBank} tone="text-savings" tile="bg-savings/15" groups={view.breakdown} pick={(group) => group.saved} />
        </section>

        <div className="flex gap-2.5">
          <div className="relative min-w-0 flex-1">
            <input
              type="search"
              aria-label="بحث في العمليات"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ابحث بالغرض أو التصنيف أو العملة…"
              className="field-input pe-11"
            />
            {query ? (
              <button
                type="button"
                aria-label="مسح البحث"
                title="مسح البحث"
                onClick={() => setQuery('')}
                className="absolute inset-y-0 end-1 my-auto grid size-10 place-items-center rounded-xl text-subtle hover:text-ink"
              >
                <X size={18} aria-hidden="true" />
              </button>
            ) : (
              <Search size={20} className="pointer-events-none absolute inset-y-0 end-3.5 my-auto text-subtle" aria-hidden="true" />
            )}
          </div>

          {/* العملة والمخصص خلف زر واحد، وعدد المختار منهما على الزر */}
          {currencies.length > 1 || items.length > 0 ? (
            <button
              type="button"
              aria-haspopup="dialog"
              aria-label={picked > 0 ? `تصفية بالعملة أو المخصص، المختار ${picked}` : 'تصفية بالعملة أو المخصص'}
              title="تصفية بالعملة أو المخصص"
              onClick={() => setPicking(true)}
              className={cx('square-btn relative size-12 border', picked > 0 ? 'border-brand-300/60 text-brand-200' : 'border-line')}
            >
              <ListFilter size={22} aria-hidden="true" />
              {picked > 0 ? (
                <span className="absolute -end-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-brand-300 text-xs font-bold leading-none text-brand-950">
                  {picked}
                </span>
              ) : null}
            </button>
          ) : null}
        </div>

        <Chips
          label="تصفية حسب النوع"
          options={FILTERS.map(({ key, label }) => ({ value: key, label, count: counts[key] }))}
          value={type}
          onChange={setType}
          className="-mx-4 px-4 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0"
        />

        {picked > 0 ? (
          <div className="flex flex-wrap gap-2">
            {currency ? <ActiveFilter label={`العملة: ${currency}`} onRemove={() => setCurrency(null)} /> : null}
            {activeItem ? <ActiveFilter label={`المخصص: ${activeItem.name}`} onRemove={() => setPickedItem(null)} /> : null}
          </div>
        ) : null}

        {activeItem ? <ItemCard item={activeItem} onAdd={() => openTransaction(null, 'expense', activeItem.name)} /> : null}
      </aside>

      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3.5 lg:col-span-7 xl:col-span-8">
        <p className="px-0.5 text-[0.82rem] text-muted" aria-live="polite">
          {countLabel(matches.length)}{' '}
          {activeItem ? `في مخصص «${activeItem.name}» عبر كل الأشهر` : filtering ? 'مطابقة' : 'في الشهر المعروض'}
        </p>

        {groups.length === 0 ? (
          <Card>
            {filtering ? (
              <EmptyState message="لا توجد نتائج مطابقة." />
            ) : (
              <EmptyState
                message="لا توجد عمليات في هذا الشهر بعد."
                action={
                  <Button onClick={() => openTransaction()}>
                    <Plus size={18} aria-hidden="true" />
                    أضف أول عملية
                  </Button>
                }
              />
            )}
          </Card>
        ) : (
          groups.map((group) => (
            <section key={group.key} aria-label={group.label}>
              <div className="flex items-baseline justify-between px-1 pb-1.5">
                <h2 className="text-[0.875rem] font-semibold text-ink-2">{group.label}</h2>
                <span className="text-xs text-subtle">{countLabel(group.items.length)}</span>
              </div>
              <div className="card p-1.5">
                {group.items.map((tx) => (
                  <TransactionRow key={tx.id} tx={tx} onClick={() => openEntry(tx)} />
                ))}
              </div>
            </section>
          ))
        )}
      </div>

      {picking ? (
        <FilterSheet
          currencies={currencies}
          items={items}
          currency={currency}
          item={item}
          onCurrency={setCurrency}
          onItem={setPickedItem}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </div>
  );
}

/** خانة من ملخص الشهر: سطر لكل عملة بقيمتها الأصلية، أو صفر بالليرة إن لم توجد عمليات */
function SummaryCell({
  label,
  icon: Icon,
  tone,
  tile,
  groups,
  pick,
}: {
  label: string;
  icon: LucideIcon;
  tone: string;
  tile: string;
  groups: readonly CurrencyBreakdown[];
  pick: (group: CurrencyBreakdown) => number;
}) {
  const rows = groups.filter((group) => pick(group) !== 0).map((group) => ({ currency: group.currency, value: pick(group) }));
  if (rows.length === 0) rows.push({ currency: BASE_CURRENCY, value: 0 });

  return (
    <div className="min-w-0 px-2.5">
      <p className="flex items-center gap-1.5 text-[0.78rem] text-subtle">
        <span className={cx('grid size-6 shrink-0 place-items-center rounded-lg', tile, tone)} aria-hidden="true">
          <Icon size={15} />
        </span>
        <span className="truncate">{label}</span>
      </p>
      <div className={cx('mt-1.5 grid gap-0.5 font-bold', tone)}>
        {rows.map((row) => (
          <FitMoney key={row.currency} value={row.value} currency={row.currency} size="0.9rem" />
        ))}
      </div>
    </div>
  );
}

function ActiveFilter({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`إزالة التصفية ${label}`}
      className="press inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-full border border-brand-300/45 bg-brand-300/14 px-3 text-[0.82rem] font-semibold text-brand-200"
    >
      <span className="truncate">{label}</span>
      <X size={15} className="shrink-0" aria-hidden="true" />
    </button>
  );
}

/** المخصص المختار: ما صُرف عليه هذا الشهر وفي كل الأشهر، مع إضافة عملية جديدة عليه */
function ItemCard({ item, onAdd }: { item: ItemSummary; onAdd: () => void }) {
  return (
    <section className="card p-3.5" aria-label={`مخصص ${item.name}`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="min-w-0 truncate font-bold">{item.name}</h2>
        <Button size="sm" className="shrink-0" onClick={onAdd}>
          <Plus size={16} aria-hidden="true" />
          إضافة
        </Button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <StatBox label="هذا الشهر" value={item.monthTotal} currency={BASE_CURRENCY} tone="text-expense" note={countLabel(item.monthCount)} />
        <StatBox label="كل الأشهر" value={item.total} currency={BASE_CURRENCY} tone="text-expense" note={countLabel(item.count)} />
      </div>
    </section>
  );
}

/** تصفية بالعملة والمخصص. كل اختيار يُطبَّق فوراً على القائمة خلف النافذة */
function FilterSheet({
  currencies,
  items,
  currency,
  item,
  onCurrency,
  onItem,
  onClose,
}: {
  currencies: readonly string[];
  items: readonly ItemSummary[];
  currency: string | null;
  item: string | null;
  onCurrency: (currency: string | null) => void;
  onItem: (item: string | null) => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      title="تصفية العمليات"
      onClose={onClose}
      action={
        currency || item ? (
          <button
            type="button"
            className="rounded-lg px-2 py-1.5 text-[0.88rem] font-bold text-brand-300 hover:text-brand-200"
            onClick={() => {
              onCurrency(null);
              onItem(null);
            }}
          >
            مسح الكل
          </button>
        ) : null
      }
      footer={
        <Button block onClick={onClose}>
          تم
        </Button>
      }
    >
      <div className="grid gap-5">
        {currencies.length > 1 ? (
          <section>
            <h3 className="mb-2 text-[0.82rem] font-semibold text-ink-2">العملة</h3>
            <Chips<string | null>
              label="العملة"
              wrap
              options={[{ value: null, label: 'كل العملات' }, ...currencies.map((name) => ({ value: name, label: name }))]}
              value={currency}
              onChange={(next) => onCurrency(next === currency ? null : next)}
            />
          </section>
        ) : null}
        {items.length > 0 ? (
          <section>
            <h3 className="mb-2 text-[0.82rem] font-semibold text-ink-2">المخصص (غرض متكرر)</h3>
            <Chips<string | null>
              label="المخصص"
              wrap
              options={items.map(({ name, count }) => ({ value: itemKey(name), label: name, count }))}
              value={item}
              onChange={(next) => onItem(next === item ? null : next)}
            />
          </section>
        ) : null}
      </div>
    </Sheet>
  );
}
