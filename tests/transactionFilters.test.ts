// تصفية سجل العمليات: القواعد نفسها في صفحة العمليات بتطبيق الموبايل
import assert from 'node:assert/strict';
import { test } from 'vitest';
import {
  countByType,
  currencyOptions,
  filterTransactions,
  groupByDay,
  isFiltering,
  type TransactionCriteria,
} from '../src/lib/transactionFilters';
import { itemKey } from '../src/lib/items';
import type { Transaction } from '../src/types';

let nextId = 0;
function tx(fields: Partial<Transaction>): Transaction {
  nextId += 1;
  return {
    id: `t${nextId}`,
    type: 'expense',
    amount: 100,
    currency: 'ليرة سورية',
    rate: null,
    toAmount: null,
    toCurrency: null,
    category: 'أخرى',
    note: '',
    date: new Date(2026, 11, 10, 12),
    pocket: 'cash',
    direction: 'deposit',
    item: null,
    isSalary: false,
    salaryUsd: null,
    isDebt: false,
    debtId: null,
    debtRole: null,
    ...fields,
  } as Transaction;
}

const base: TransactionCriteria = { month: '2026-12', type: 'all', query: '', item: null, currency: null };
const ids = (list: Transaction[]) => list.map((t) => t.id);

const fuel = tx({ note: 'بنزين', category: 'مواصلات', item: 'السيارة', amount: 250 });
const oldFuel = tx({ note: 'بنزين قديم', category: 'مواصلات', item: 'السياره', date: new Date(2026, 9, 3, 12) });
const salary = tx({ type: 'income', category: 'راتب', note: '', isSalary: true, amount: 90000 });
const dollars = tx({ type: 'exchange', currency: 'دولار', toCurrency: 'ليرة سورية', toAmount: 1590, amount: 10 });
const payment = tx({ type: 'expense', isDebt: true, debtId: 'd1', debtRole: 'pay', note: 'سداد إلى أحمد', item: 'السيارة' });
const all = [fuel, salary, dollars, payment, oldFuel];

test('بلا تصفية تظهر عمليات الشهر المعروض وحده', () => {
  assert.deepEqual(ids(filterTransactions(all, base)), ids([fuel, salary, dollars, payment]));
  assert.deepEqual(ids(filterTransactions(all, { ...base, month: '2026-10' })), ids([oldFuel]));
});

test('حركات الديون في تبويب الديون فقط، لا في المصروف ولا الدخل', () => {
  assert.deepEqual(ids(filterTransactions(all, { ...base, type: 'expense' })), ids([fuel]));
  assert.deepEqual(ids(filterTransactions(all, { ...base, type: 'debt' })), ids([payment]));
});

test('المخصص المختار يعرض عملياته من كل الأشهر، ولا يضم حركات الديون', () => {
  const criteria = { ...base, item: itemKey('السيارة') };
  assert.deepEqual(ids(filterTransactions(all, criteria)), ids([fuel, oldFuel]));
});

test('تصفية العملة تأخذ عملة المبلغ المدفوع', () => {
  assert.deepEqual(ids(filterTransactions(all, { ...base, currency: 'دولار' })), ids([dollars]));
});

test('البحث يتجاهل اختلاف الهمزات والفراغات، ويجد الراتب وعملة المستلم والمبلغ', () => {
  const find = (query: string) => ids(filterTransactions(all, { ...base, query }));
  assert.deepEqual(find('  احمد '), ids([payment]));
  assert.deepEqual(find('راتب'), ids([salary]));
  assert.deepEqual(find('250'), ids([fuel]));
  assert.deepEqual(find('لا يوجد'), []);
});

test('عدد كل تبويب يتبع الشهر، أو المخصص المختار إن وُجد، ولا يتأثر بالبحث والعملة', () => {
  const month = { all: 4, expense: 1, income: 1, exchange: 1, savings: 0, debt: 1 };
  assert.deepEqual(countByType(all, base), month);
  assert.deepEqual(countByType(all, { ...base, query: 'بنزين', currency: 'دولار' }), month);
  assert.deepEqual(countByType(all, { ...base, item: itemKey('السيارة') }), {
    all: 2,
    expense: 2,
    income: 0,
    exchange: 0,
    savings: 0,
    debt: 0,
  });
});

test('العمليات تُجمع حسب اليوم بترتيبها، والعنوان بالتسمية القريبة', () => {
  const today = new Date(2026, 11, 10, 9);
  const yesterday = tx({ date: new Date(2026, 11, 9, 12) });
  const groups = groupByDay([fuel, salary, yesterday], today);
  assert.deepEqual(
    groups.map((g) => [g.key, g.label, ids(g.items)]),
    [
      ['2026-12-10', 'اليوم', ids([fuel, salary])],
      ['2026-12-09', 'أمس', ids([yesterday])],
    ],
  );
});

test('العملات المتاحة للتصفية بلا تكرار: الليرة ثم الدولار ثم البقية', () => {
  const list = [tx({ currency: 'يورو' }), dollars, tx({ currency: 'دينار' }), fuel, salary];
  assert.deepEqual(currencyOptions(list), ['ليرة سورية', 'دولار', 'دينار', 'يورو']);
  assert.deepEqual(currencyOptions([]), []);
});

test('التصفية فعّالة مع بحث أو نوع أو عملة، والمخصص يوصف وحده', () => {
  assert.equal(isFiltering(base), false);
  assert.equal(isFiltering({ ...base, query: '   ' }), false);
  assert.equal(isFiltering({ ...base, query: 'خبز' }), true);
  assert.equal(isFiltering({ ...base, type: 'income' }), true);
  assert.equal(isFiltering({ ...base, currency: 'دولار' }), true);
  assert.equal(isFiltering({ ...base, item: 'x' }), false);
});
