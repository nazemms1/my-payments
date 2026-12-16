import { test } from 'vitest';
import assert from 'node:assert/strict';
import { currencyBreakdown, BASE_CURRENCY, USD, type Entry } from '../src/lib/finance';

const KEY = '2026-12';

function entry(over: Partial<Entry>): Entry {
  return {
    type: 'expense',
    amount: 0,
    currency: BASE_CURRENCY,
    date: new Date(2026, 11, 5, 12),
    category: 'أخرى',
    isDebt: false,
    direction: 'deposit',
    pocket: 'cash',
    ...over,
  };
}

test('الدخل بالدولار والليرة يبقى كل واحد بقيمته الأصلية، ولا يُجمع أحدهما مع الآخر', () => {
  const rows = currencyBreakdown(
    [
      entry({ type: 'income', amount: 150000, date: new Date(2026, 11, 1, 12) }),
      entry({ type: 'income', amount: 500, currency: USD, date: new Date(2026, 11, 3, 12) }),
      entry({ amount: 20000, category: 'طعام ومطاعم' }),
      entry({ amount: 50, currency: USD, category: 'مواصلات' }),
    ],
    KEY,
  );

  assert.deepEqual(
    rows.map((r) => [r.currency, r.income, r.expense, r.remaining]),
    [
      [BASE_CURRENCY, 150000, 20000, 130000],
      [USD, 500, 50, 450],
    ],
  );
});

test('الليرة أولاً ثم الدولار ثم غيرهما، والعملة بلا عمليات لا تظهر', () => {
  const rows = currencyBreakdown(
    [
      entry({ type: 'income', amount: 40, currency: 'يورو' }),
      entry({ type: 'income', amount: 500, currency: USD }),
      entry({ type: 'income', amount: 1000 }),
      entry({ type: 'income', amount: 9999, date: new Date(2026, 10, 30, 12) }),
    ],
    KEY,
  );
  assert.deepEqual(
    rows.map((r) => r.currency),
    [BASE_CURRENCY, USD, 'يورو'],
  );
});

test('المدخرات بعملتها: الإيداع يزيدها، والسحب ينقصها بالمبلغ نفسه، والمستلم بالليرة لا يُحسب هنا', () => {
  const rows = currencyBreakdown(
    [
      entry({ type: 'savings', amount: 100, currency: USD, direction: 'deposit' }),
      entry({ type: 'savings', amount: 40, currency: USD, direction: 'withdraw', toAmount: 6360, toCurrency: BASE_CURRENCY }),
    ],
    KEY,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].currency, USD);
  assert.equal(rows[0].saved, 60);
  assert.equal(rows[0].income, 0);
});

test('الديون مستبعدة، والعمليات في شهر آخر لا تدخل', () => {
  const rows = currencyBreakdown(
    [
      entry({ type: 'expense', amount: 79500, isDebt: true, debtRole: 'pay' }),
      entry({ type: 'income', amount: 318000, isDebt: true, debtRole: 'open' }),
      entry({ type: 'expense', amount: 700, date: new Date(2026, 9, 2, 12) }),
      entry({ type: 'expense', amount: 300 }),
    ],
    KEY,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].expense, 300);
  assert.equal(rows[0].count, 1);
});

test('تصنيفات المصاريف تُحسب لكل عملة على حدة، بنسبتها من مصاريف تلك العملة', () => {
  const rows = currencyBreakdown(
    [
      entry({ amount: 6000, category: 'طعام ومطاعم' }),
      entry({ amount: 2000, category: 'مواصلات' }),
      entry({ amount: 30, currency: USD, category: 'مواصلات' }),
      entry({ amount: 10, currency: USD, category: 'طعام ومطاعم' }),
    ],
    KEY,
  );
  const [syp, usd] = rows;
  assert.deepEqual(
    syp.categories.map((c) => [c.name, c.amount, c.pct]),
    [
      ['طعام ومطاعم', 6000, 75],
      ['مواصلات', 2000, 25],
    ],
  );
  assert.deepEqual(
    usd.categories.map((c) => [c.name, c.amount, c.pct]),
    [
      ['مواصلات', 30, 75],
      ['طعام ومطاعم', 10, 25],
    ],
  );
});
