import { test } from 'vitest';
import assert from 'node:assert/strict';
import { buildTransaction, validateTransaction, type TransactionFormValues } from '../src/lib/transactionForm';

import { BASE_CURRENCY, USD } from '../src/lib/finance';

const DATE = new Date(2026, 11, 15, 12);

function values(over: Partial<TransactionFormValues>): TransactionFormValues {
  return {
    type: 'expense',
    amount: '100',
    currency: BASE_CURRENCY,
    rate: '',
    toAmount: '',
    toCurrency: '',
    category: 'طعام ومطاعم',
    note: '  غداء  ',
    date: '2026-12-15',
    pocket: 'cash',
    direction: 'deposit',
    item: '',
    ...over,
  };
}

test('السحب من المدخرات: المستلم بالليرة مطلوب، وسعر الدولار يُحسب منه', () => {
  const missing = buildTransaction(
    values({ type: 'savings', direction: 'withdraw', currency: USD, amount: '100', toAmount: '' }),
    DATE,
  );
  assert.deepEqual(missing, { ok: false, error: 'أدخل المبلغ الذي استلمته بالليرة' });

  const ok = buildTransaction(
    values({ type: 'savings', direction: 'withdraw', currency: USD, amount: '100', toAmount: '15900', rate: '' }),
    DATE,
  );
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value.rate, 159);
    assert.equal(ok.value.toCurrency, BASE_CURRENCY);
    assert.equal(ok.value.toAmount, 15900);
    assert.equal(ok.value.direction, 'withdraw');
  }
});

test('الدفع من المدخرات يُحفظ مع المصروف فقط، والدخل يبقى من المحفظة', () => {
  const spent = buildTransaction(values({ pocket: 'savings', currency: USD, rate: '159', amount: '20' }), DATE);
  assert.equal(spent.ok, true);
  if (spent.ok) assert.equal(spent.value.pocket, 'savings');

  const income = buildTransaction(values({ type: 'income', pocket: 'savings', category: 'راتب' }), DATE);
  assert.equal(income.ok, true);
  if (income.ok) assert.equal(income.value.pocket, 'cash');
});

test('مبلغ صفر أو فارغ يُرفض برسالة واضحة', () => {
  const zero = buildTransaction(values({ amount: '0' }), DATE);
  assert.deepEqual(zero, { ok: false, error: 'أدخل مبلغاً أكبر من صفر' });
  const empty = buildTransaction(values({ amount: '' }), DATE);
  assert.equal(empty.ok, false);
});

test('عملية الدولار تتطلب سعر صرف ويُحفظ معها', () => {
  const missing = buildTransaction(values({ currency: USD, rate: '' }), DATE);
  assert.deepEqual(missing, { ok: false, error: 'أدخل سعر الصرف' });

  const ok = buildTransaction(values({ currency: USD, rate: '158.5', amount: '20' }), DATE);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value.rate, 158.5);
    assert.equal(ok.value.currency, USD);
    assert.equal(ok.value.amount, 20);
  }
});

test('عملة الليرة لا تحمل سعر صرف حتى لو كُتب في الحقل', () => {
  const result = buildTransaction(values({ rate: '159' }), DATE);
  assert.equal(result.ok, true);
  if (result.ok) assert.equal(result.value.rate, null);
});

test('الملاحظة تُقص من الفراغات ويُحفظ التاريخ كما هو', () => {
  const result = buildTransaction(values({}), DATE);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.value.note, 'غداء');
    assert.equal(result.value.date, DATE);
  }
});

test('الادخار الذي يُصرَّف إلى عملة أخرى يتطلب عملة المبلغ المستلم', () => {
  const missingCurrency = buildTransaction(values({ type: 'savings', toAmount: '50' }), DATE);
  assert.deepEqual(missingCurrency, { ok: false, error: 'أدخل عملة المبلغ المستلم' });

  const ok = buildTransaction(values({ type: 'savings', toAmount: '50', toCurrency: USD }), DATE);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value.toAmount, 50);
    assert.equal(ok.value.toCurrency, USD);
  }
});

test('التاريخ غير الصالح يُرفض', () => {
  const result = buildTransaction(values({}), null);
  assert.deepEqual(result, { ok: false, error: 'اختر التاريخ' });
});

test('التحقق يُرجع كل الحقول المعيبة معاً، لتُعلَّم كلها في الواجهة', () => {
  const problems = validateTransaction(values({ amount: '', currency: USD, rate: '' }), DATE);
  assert.deepEqual(problems.map((p) => p.field), ['amount', 'rate']);
  assert.equal(problems[0].message, 'أدخل مبلغاً أكبر من صفر');
  assert.equal(problems[1].message, 'أدخل سعر الصرف');
});

test('التحقق مع مبلغ صفر وتاريخ فارغ يُرجع الحقلين بالترتيب', () => {
  const problems = validateTransaction(values({ amount: '0' }), null);
  assert.deepEqual(problems.map((p) => p.field), ['amount', 'date']);
});

test('عملية صالحة لا تُرجع أي خطأ، ورسالة البناء هي أول خطأ من التحقق', () => {
  assert.deepEqual(validateTransaction(values({}), DATE), []);

  const both = values({ amount: '0', currency: USD, rate: '' });
  assert.equal(buildTransaction(both, DATE).ok, false);
  assert.deepEqual(buildTransaction(both, DATE), { ok: false, error: 'أدخل مبلغاً أكبر من صفر' });
});
