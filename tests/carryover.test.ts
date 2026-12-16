import { test } from 'vitest';
import assert from 'node:assert/strict';
import { BASE_CURRENCY, USD, cashLedger, currenciesIn, isActiveLedger, monthKeyOf, salaryBasis, walletBalance } from '../src/lib/finance';
import type { Transaction } from '../src/types';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day, 12);
const DEC = '2026-12';

function tx(over: Partial<Transaction>): Transaction {
  return {
    id: 't',
    type: 'expense',
    amount: 0,
    currency: BASE_CURRENCY,
    rate: null,
    toAmount: null,
    toCurrency: null,
    category: 'أخرى',
    note: '',
    date: d(2026, 12, 5),
    isDebt: false,
    debtId: null,
    debtRole: null,
    isSalary: false,
    salaryUsd: null,
    pocket: 'cash',
    direction: 'deposit',
    item: null,
    ...over,
  };
}

/** رصيد المحفظة بنهاية شهر، من كل العمليات حتى آخره، لمقارنته بالكشف */
const walletThrough = (txs: Transaction[], key: string, currency: string) =>
  walletBalance(
    txs.filter((t) => monthKeyOf(t.date) <= key),
    currency,
  );

/** عمليات متنوعة على عدة أشهر: راتب، ومصاريف، ومدخرات بالليرة والدولار، وديون، ومصاريف من المدخرات */
const MIXED: Transaction[] = [
  tx({ id: 's1', type: 'income', amount: 150_000, category: 'راتب', isSalary: true, date: d(2026, 9, 1) }),
  tx({ id: 'u1', type: 'income', amount: 500, currency: USD, rate: 159, date: d(2026, 10, 3) }),
  tx({ id: 'e1', amount: 12_000, date: d(2026, 10, 9) }),
  tx({ id: 'sv1', type: 'savings', direction: 'deposit', currency: USD, amount: 100, date: d(2026, 10, 12) }),
  tx({ id: 'sv2', type: 'savings', direction: 'withdraw', currency: USD, amount: 40, toAmount: 6_360, toCurrency: BASE_CURRENCY, date: d(2026, 11, 2) }),
  tx({ id: 'ex', amount: 3_000, pocket: 'savings', date: d(2026, 11, 5) }),
  tx({ id: 'open', type: 'income', amount: 318_000, isDebt: true, debtId: 'x', debtRole: 'open', date: d(2026, 11, 7) }),
  tx({ id: 'd1', type: 'expense', amount: 79_500, isDebt: true, debtId: 'x', debtRole: 'pay', date: d(2026, 11, 7) }),
  tx({ id: 'd2', type: 'income', amount: 50, currency: USD, isDebt: true, debtId: 'y', debtRole: 'pay', date: d(2026, 12, 1) }),
  tx({ id: 's2', type: 'income', amount: 160_000, category: 'راتب', isSalary: true, date: d(2026, 12, 1) }),
];

test('المتبقي من شهر يصبح مرحّل الشهر التالي، ولا يُصفَّر', () => {
  const txs = [
    tx({ id: 's', type: 'income', amount: 150_000, category: 'راتب', isSalary: true, date: d(2026, 11, 1) }),
    tx({ id: 'e1', amount: 20_000, date: d(2026, 11, 10) }),
    tx({ id: 'sv', type: 'savings', direction: 'deposit', amount: 30_000, date: d(2026, 11, 20) }),
    tx({ id: 'e2', amount: 10_000, date: d(2026, 12, 3) }),
  ];
  const nov = cashLedger(txs, '2026-11', BASE_CURRENCY);
  assert.equal(nov.opening, 0);
  assert.equal(nov.closing, 100_000);

  const dec = cashLedger(txs, DEC, BASE_CURRENCY);
  assert.equal(dec.opening, nov.closing);
  assert.equal(dec.expense, 10_000);
  assert.equal(dec.closing, 90_000);
});

test('الكشف يطابق رصيد المحفظة بنهاية كل شهر، لكل عملة، دون فرق', () => {
  for (const key of ['2026-09', '2026-10', '2026-11', DEC, '2027-01']) {
    for (const currency of [BASE_CURRENCY, USD]) {
      assert.equal(cashLedger(MIXED, key, currency).closing, walletThrough(MIXED, key, currency), `${key} ${currency}`);
    }
  }
});

test('كل سطر في الكشف يحمل حركته الصحيحة: الدين والمدخرات مفصولة، والمصاريف من المدخرات لا تمسّ المحفظة', () => {
  // الليرة: 150000 في أيلول، ثم -12000 في تشرين الأول، فالمرحّل لتشرين الثاني 138000
  const nov = cashLedger(MIXED, '2026-11', BASE_CURRENCY);
  assert.equal(nov.opening, 138_000);
  assert.equal(nov.expense, 0, 'المصروف من المدخرات لا يُحسب من المحفظة');
  assert.equal(nov.debtOut, 79_500, 'سداد دين عليّ نقداً');
  assert.equal(nov.savingsOut, 6_360, 'سحب من المدخرات بالدولار إلى الليرة');
  assert.equal(nov.closing, 138_000 - 79_500 + 6_360);

  // الفتح الأصلي للدين لا يغيّر المحفظة، فلا يظهر في الكشف
  const dec = cashLedger(MIXED, DEC, BASE_CURRENCY);
  assert.equal(dec.income, 160_000);
  assert.equal(dec.opening, nov.closing);
  assert.equal(dec.closing, nov.closing + 160_000);
});

test('العملات مستقلة: دولار الإيداع في المدخرات لا يدخل الليرة، وسحبه يظهر بالليرة فقط', () => {
  const usdOct = cashLedger(MIXED, '2026-10', USD);
  assert.equal(usdOct.income, 500);
  assert.equal(usdOct.savingsIn, 100);
  assert.equal(usdOct.closing, 400);

  const usdDec = cashLedger(MIXED, DEC, USD);
  assert.equal(usdDec.opening, 400);
  assert.equal(usdDec.debtIn, 50, 'سداد دين لك بالدولار');
  assert.equal(usdDec.closing, 450);

  // الليرة في تشرين الأول لا تتأثر بالدولار إطلاقاً
  assert.equal(cashLedger(MIXED, '2026-10', BASE_CURRENCY).closing, 138_000);
});

test('الراتب المرحّل: شهر بلا راتب مسجّل يأخذ آخر راتب قبله، وإن سُجّل راتب جديد فهو الأحدث', () => {
  const txs = [tx({ id: 's1', type: 'income', amount: 150_000, isSalary: true, category: 'راتب', date: d(2026, 10, 1) })];
  const nov = salaryBasis({ txs, key: '2026-11', todayKey: DEC, usd: 1000, rate: 159 });
  assert.deepEqual(nov, { amount: 150_000, source: 'carried', fromKey: '2026-10' });

  const withNewer = [...txs, tx({ id: 's2', type: 'income', amount: 160_000, isSalary: true, category: 'راتب', date: d(2026, 11, 1) })];
  const dec = salaryBasis({ txs: withNewer, key: DEC, todayKey: DEC, usd: 1000, rate: 159 });
  assert.deepEqual(dec, { amount: 160_000, source: 'carried', fromKey: '2026-11' });
});

test('العملات الموجودة: الليرة أولاً ثم الدولار، وتُضاف عملة التحويل من المدخرات', () => {
  const txs = [
    tx({ id: 'a', type: 'income', amount: 10, currency: 'يورو' }),
    tx({ id: 'b', type: 'income', amount: 5, currency: USD }),
    tx({ id: 'c', type: 'savings', direction: 'withdraw', currency: USD, amount: 1, toAmount: 9, toCurrency: 'ريال' }),
  ];
  assert.deepEqual(currenciesIn(txs), [BASE_CURRENCY, USD, 'ريال', 'يورو']);
});

test('العملة بلا رصيد ولا حركة لا تُعدّ نشطة، والتي فيها مرحّل تُعدّ نشطة', () => {
  assert.equal(isActiveLedger(cashLedger([], DEC, USD)), false);
  assert.equal(isActiveLedger(cashLedger(MIXED, DEC, USD)), true);
});
