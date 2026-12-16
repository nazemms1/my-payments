import { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { MonthBar } from '../../components/layout/MonthBar';
import { Button, Card, IconButton, Money } from '../../components/ui';
import { useFinance } from '../../finance/FinanceProvider';
import { BASE_CURRENCY, monthKeyOf, USD } from '../../lib/finance';
import { dayLabel, toInputDate } from '../../lib/format';
import { normalizeArabic } from '../../lib/parser';
import { itemKey, summarizeItems } from '../../lib/items';
import type { Transaction } from '../../types';
import { useSheets } from '../sheets/SheetsProvider';
import { useOpenEntry } from '../sheets/useOpenEntry';
import { TransactionRow } from './TransactionRow';

type FilterKey = 'all' | 'expense' | 'income' | 'exchange' | 'savings' | 'debt';

const FILTERS: ReadonlyArray<{ key: FilterKey; label: string }> = [
  { key: 'all', label: 'الكل' },
  { key: 'expense', label: 'مصروف' },
  { key: 'income', label: 'دخل' },
  { key: 'exchange', label: 'صرف' },
  { key: 'savings', label: 'مدخرات' },
  { key: 'debt', label: 'ديون' },
];

/** الديون تُعرض في تبويب الديون فقط، ولا تُحسب ضمن الدخل أو المصروف */
function matchesFilter(tx: Transaction, filter: FilterKey): boolean {
  if (filter === 'all') return true;
  if (filter === 'debt') return tx.isDebt;
  return tx.type === filter && !tx.isDebt;
}

function searchText(tx: Transaction): string {
  return normalizeArabic(
    [tx.note, tx.category, tx.item ?? '', tx.currency, tx.toCurrency ?? '', String(tx.amount), tx.isSalary ? 'راتب' : ''].join(' '),
  ).toLowerCase();
}

/** عملية تنتمي إلى المخصص بمفتاحه: مصروف يحمل اسمه */
function inItem(tx: Transaction, key: string): boolean {
  return tx.type === 'expense' && !tx.isDebt && tx.item !== null && itemKey(tx.item) === key;
}

interface DayGroup {
  key: string;
  label: string;
  items: Transaction[];
}

/**
 * قائمة عمليات الشهر المعروض. على الحاسوب: ملخص الشهر والبحث والتصفية في عمود ثابت،
 * والعمليات في العمود الأوسع. على الجوال: تتكدس بالترتيب نفسه.
 */
export function TransactionsPage() {
  const { transactions, month, view } = useFinance();
  const openEntry = useOpenEntry();
  const { openTransaction } = useSheets();
  const [filter, setFilter] = useState<FilterKey>('all');
  const [query, setQuery] = useState('');
  /** مفتاح المخصص المختار، أو null لعرض كل العمليات */
  const [itemFilter, setItemFilter] = useState<string | null>(null);
  /** العملة المختارة للتصفية، أو null لعرض كل العملات */
  const [currencyFilter, setCurrencyFilter] = useState<string | null>(null);
  /** العملات الموجودة في السجل: الليرة أولاً ثم الدولار ثم غيرهما */
  const currencyOptions = useMemo(
    () =>
      [...new Set(transactions.map((t) => t.currency))].sort(
        (a, b) => (a === BASE_CURRENCY ? 0 : a === USD ? 1 : 2) - (b === BASE_CURRENCY ? 0 : b === USD ? 1 : 2),
      ),
    [transactions],
  );
  const fxRate = view.settings.fxRate;

  /** المخصصات من كل الأشهر، لتُعرض شرائح وإجماليات */
  const items = useMemo(() => summarizeItems(transactions, month, fxRate), [transactions, month, fxRate]);
  const recentItems = useMemo(
    () => [...items].sort((a, b) => b.lastDate.getTime() - a.lastDate.getTime()),
    [items],
  );
  const activeItem = itemFilter ? items.find((item) => itemKey(item.name) === itemFilter) : undefined;

  /**
   * عدد عمليات كل تبويب، ليظهر على الشريحة. مع اختيار مخصص تُحسب على عملياته وحدها،
   * لأن القائمة حينها تعرضها من كل الأشهر.
   */
  const counts = useMemo(() => {
    const result: Record<FilterKey, number> = { all: 0, expense: 0, income: 0, exchange: 0, savings: 0, debt: 0 };
    for (const tx of transactions) {
      const inScope = itemFilter ? inItem(tx, itemFilter) : monthKeyOf(tx.date) === month;
      if (!inScope) continue;
      for (const item of FILTERS) if (matchesFilter(tx, item.key)) result[item.key] += 1;
    }
    return result;
  }, [transactions, month, itemFilter]);

  const groups = useMemo<DayGroup[]>(() => {
    const needle = normalizeArabic(query.trim()).toLowerCase();
    const map = new Map<string, DayGroup>();
    for (const tx of transactions) {
      // المخصص المختار يعرض عملياته من كل الأشهر، لأن الهدف متابعة تراكمه
      const inScope = itemFilter ? inItem(tx, itemFilter) : monthKeyOf(tx.date) === month;
      if (!inScope) continue;
      if (!matchesFilter(tx, filter)) continue;
      if (currencyFilter && tx.currency !== currencyFilter) continue;
      if (needle && !searchText(tx).includes(needle)) continue;

      const key = toInputDate(tx.date);
      let group = map.get(key);
      if (!group) {
        group = { key, label: dayLabel(tx.date, view.today), items: [] };
        map.set(key, group);
      }
      group.items.push(tx);
    }
    return [...map.values()];
  }, [transactions, month, filter, query, itemFilter, currencyFilter, view.today]);

  const count = groups.reduce((sum, g) => sum + g.items.length, 0);
  const filtering = Boolean(query.trim()) || filter !== 'all' || currencyFilter !== null;

  /** مجموع كل عملة على حدة لبند واحد: الدخل أو المصاريف أو المدخرات. العملات الصفرية لا تظهر */
  const summaryRows = (key: 'income' | 'expense' | 'saved') =>
    view.breakdown
      .filter((group) => group[key] !== 0)
      .map((group) => ({ currency: group.currency, value: group[key] }));

  const toggleItem = (key: string) => setItemFilter((current) => (current === key ? null : key));

  return (
    <div className="grid gap-5">
      <MonthBar />

      <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
        <aside className="grid gap-4 lg:sticky lg:top-6 lg:col-span-4">
          <section aria-label="ملخص الشهر لكل عملة" className="grid gap-2">
            <p className="text-xs font-medium text-subtle">ملخص الشهر، كل عملة على حدة</p>
            <div className="grid grid-cols-3 gap-2">
              <SummaryTile label="الدخل" rows={summaryRows('income')} tone="text-income" />
              <SummaryTile label="المصاريف" rows={summaryRows('expense')} tone="text-expense" />
              <SummaryTile label="المدخرات" rows={summaryRows('saved')} tone="text-savings" />
            </div>
          </section>

          {recentItems.length > 0 ? (
            <section aria-label="المخصصات" className="grid gap-2">
              <p className="text-xs font-medium text-subtle">المخصصات</p>
              <div role="group" aria-label="تصفية حسب المخصص" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                {recentItems.map((item) => {
                  const key = itemKey(item.name);
                  return (
                    <button
                      key={key}
                      type="button"
                      className="chip shrink-0"
                      aria-pressed={itemFilter === key}
                      onClick={() => toggleItem(key)}
                    >
                      {item.name}
                      <span className="num ms-1.5 text-xs opacity-70">{item.count}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          ) : null}

          {activeItem ? (
            <section aria-label={`مخصص ${activeItem.name}`} className="glass grid gap-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate font-bold">{activeItem.name}</p>
                <div className="flex shrink-0 items-center gap-2">
                  <Button size="sm" onClick={() => openTransaction(null, 'expense', activeItem.name)}>
                    <Plus size={14} aria-hidden="true" />
                    إضافة
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setItemFilter(null)}>
                    إلغاء
                  </Button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-2xl bg-black/20 p-3">
                  <p className="text-[0.7rem] font-medium text-subtle sm:text-xs">هذا الشهر</p>
                  <p className="num mt-1 truncate text-sm font-bold text-expense">
                    <Money value={activeItem.monthTotal} />
                  </p>
                  <p className="text-xs text-subtle">
                    {activeItem.monthCount} {activeItem.monthCount === 1 ? 'عملية' : 'عمليات'}
                  </p>
                </div>
                <div className="rounded-2xl bg-black/20 p-3">
                  <p className="text-[0.7rem] font-medium text-subtle sm:text-xs">كل الأشهر</p>
                  <p className="num mt-1 truncate text-sm font-bold text-expense">
                    <Money value={activeItem.total} />
                  </p>
                  <p className="text-xs text-subtle">
                    {activeItem.count} {activeItem.count === 1 ? 'عملية' : 'عمليات'}
                  </p>
                </div>
              </div>
            </section>
          ) : null}

          <div className="grid gap-3">
            <label className="relative block">
              <span className="sr-only">بحث في العمليات</span>
              <Search size={16} className="pointer-events-none absolute inset-y-0 start-4 my-auto text-subtle" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="ابحث بالغرض أو التصنيف أو العملة…"
                className="field-input ps-11 pe-11"
              />
              {query ? (
                <IconButton
                  label="مسح البحث"
                  onClick={() => setQuery('')}
                  className="absolute inset-y-0 end-2 my-auto size-8"
                >
                  <X size={14} />
                </IconButton>
              ) : null}
            </label>

            {currencyOptions.length > 1 ? (
              <div role="group" aria-label="تصفية حسب العملة" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                <button type="button" className="chip shrink-0" aria-pressed={currencyFilter === null} onClick={() => setCurrencyFilter(null)}>
                  كل العملات
                </button>
                {currencyOptions.map((currency) => (
                  <button
                    key={currency}
                    type="button"
                    className="chip shrink-0"
                    aria-pressed={currencyFilter === currency}
                    onClick={() => setCurrencyFilter(currencyFilter === currency ? null : currency)}
                  >
                    {currency}
                  </button>
                ))}
              </div>
            ) : null}

            {/* على الجوال تمرّر الشرائح أفقياً بدل أن تلتف على أكثر من سطر */}
            <div role="group" aria-label="تصفية العمليات" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {FILTERS.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className="chip shrink-0"
                  aria-pressed={filter === item.key}
                  onClick={() => setFilter(item.key)}
                >
                  {item.label}
                  <span className="num ms-1.5 text-xs opacity-70">{counts[item.key]}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        <div className="grid min-w-0 gap-4 lg:col-span-8">
          <p className="text-xs text-subtle" aria-live="polite">
            {count} {count === 1 ? 'عملية' : 'عمليات'}{' '}
            {activeItem ? `في مخصص «${activeItem.name}» عبر كل الأشهر` : filtering ? 'مطابقة' : 'في الشهر المعروض'}
          </p>

          {groups.length === 0 ? (
            <Card>
              {filtering ? (
                <p className="py-10 text-center text-sm text-subtle">لا توجد نتائج مطابقة.</p>
              ) : (
                <div className="grid justify-items-center gap-3 py-10 text-center">
                  <p className="text-sm text-subtle">لا توجد عمليات في هذا الشهر بعد.</p>
                  <Button onClick={() => openTransaction()}>
                    <Plus size={16} aria-hidden="true" />
                    أضف أول عملية
                  </Button>
                </div>
              )}
            </Card>
          ) : (
            groups.map((group) => (
              <section key={group.key} aria-label={group.label} className="grid gap-2">
                <div className="flex items-baseline justify-between px-1">
                  <h2 className="text-sm font-semibold text-ink-2">{group.label}</h2>
                  <span className="text-xs text-subtle">
                    {group.items.length} {group.items.length === 1 ? 'عملية' : 'عمليات'}
                  </span>
                </div>
                <div className="glass p-2">
                  {group.items.map((tx) => (
                    <TransactionRow key={tx.id} tx={tx} onClick={() => openEntry(tx)} />
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/** خانة ملخص: سطر لكل عملة بقيمتها الأصلية، أو صفر بالليرة إن لم توجد عمليات */
function SummaryTile({
  label,
  rows,
  tone,
}: {
  label: string;
  rows: ReadonlyArray<{ currency: string; value: number }>;
  tone: string;
}) {
  return (
    <div className="glass p-3">
      <p className="text-[0.7rem] font-medium text-subtle sm:text-xs">{label}</p>
      <div className="mt-1 grid gap-0.5">
        {rows.length === 0 ? (
          <p className={`truncate text-sm font-bold sm:text-base ${tone}`}>
            <Money value={0} currency={BASE_CURRENCY} />
          </p>
        ) : (
          rows.map((row) => (
            <p key={row.currency} className={`truncate text-sm font-bold sm:text-base ${tone}`}>
              <Money value={row.value} currency={row.currency} />
            </p>
          ))
        )}
      </div>
    </div>
  );
}
