// تصفية سجل العمليات: نطاق الشهر أو المخصص، ثم النوع والعملة والبحث.
// منطق نقي يطابق صفحة العمليات في تطبيق الموبايل.
import type { Transaction } from '../types';
import { currencyRank, monthKeyOf } from './finance';
import { dayLabel, toInputDate } from './format';
import { itemKey } from './items';
import { normalizeArabic } from './parser';

export type FilterKey = 'all' | 'expense' | 'income' | 'exchange' | 'savings' | 'debt';

export const FILTERS: ReadonlyArray<{ key: FilterKey; label: string }> = [
  { key: 'all', label: 'الكل' },
  { key: 'expense', label: 'مصروف' },
  { key: 'income', label: 'دخل' },
  { key: 'exchange', label: 'صرف' },
  { key: 'savings', label: 'مدخرات' },
  { key: 'debt', label: 'ديون' },
];

export interface TransactionCriteria {
  month: string;
  type: FilterKey;
  query: string;
  /** مفتاح المخصص المختار، أو null. مع اختياره تُعرض عملياته من كل الأشهر لمتابعة تراكمه */
  item: string | null;
  currency: string | null;
}

export interface DayGroup {
  key: string;
  label: string;
  items: Transaction[];
}

/** الديون تُعرض في تبويب الديون فقط، ولا تُحسب ضمن الدخل أو المصروف */
function matchesType(tx: Transaction, type: FilterKey): boolean {
  if (type === 'all') return true;
  if (type === 'debt') return tx.isDebt;
  return tx.type === type && !tx.isDebt;
}

function inScope(tx: Transaction, { month, item }: Pick<TransactionCriteria, 'month' | 'item'>): boolean {
  if (item === null) return monthKeyOf(tx.date) === month;
  return tx.type === 'expense' && !tx.isDebt && tx.item !== null && itemKey(tx.item) === item;
}

const searchable = (text: string): string => normalizeArabic(text).toLowerCase();

function searchText(tx: Transaction): string {
  return searchable(
    [tx.note, tx.category, tx.item ?? '', tx.currency, tx.toCurrency ?? '', String(tx.amount), tx.isSalary ? 'راتب' : ''].join(' '),
  );
}

export function filterTransactions(txs: readonly Transaction[], criteria: TransactionCriteria): Transaction[] {
  const needle = searchable(criteria.query.trim());
  return txs.filter(
    (tx) =>
      inScope(tx, criteria) &&
      matchesType(tx, criteria.type) &&
      (criteria.currency === null || tx.currency === criteria.currency) &&
      (needle === '' || searchText(tx).includes(needle)),
  );
}

/** عدد عمليات كل تبويب ضمن النطاق (الشهر أو المخصص)، ليظهر على شريحته */
export function countByType(
  txs: readonly Transaction[],
  scope: Pick<TransactionCriteria, 'month' | 'item'>,
): Record<FilterKey, number> {
  const counts: Record<FilterKey, number> = { all: 0, expense: 0, income: 0, exchange: 0, savings: 0, debt: 0 };
  for (const tx of txs) {
    if (!inScope(tx, scope)) continue;
    for (const { key } of FILTERS) if (matchesType(tx, key)) counts[key] += 1;
  }
  return counts;
}

export function groupByDay(txs: readonly Transaction[], today: Date): DayGroup[] {
  const groups = new Map<string, DayGroup>();
  for (const tx of txs) {
    const key = toInputDate(tx.date);
    const group = groups.get(key) ?? { key, label: dayLabel(tx.date, today), items: [] };
    group.items.push(tx);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/** العملات الموجودة في السجل: الليرة أولاً ثم الدولار ثم غيرهما */
export function currencyOptions(txs: readonly Transaction[]): string[] {
  return [...new Set(txs.map((tx) => tx.currency))].sort(
    (a, b) => currencyRank(a) - currencyRank(b) || a.localeCompare(b, 'ar'),
  );
}

/** هل ضُيّقت القائمة ببحث أو نوع أو عملة؟ المخصص يوصف وحده في سطر العدد */
export function isFiltering({ query, type, currency }: TransactionCriteria): boolean {
  return query.trim() !== '' || type !== 'all' || currency !== null;
}
