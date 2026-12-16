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

test('تسوية المدخرات تحفظ مصدرها عند التعديل ولا تنتقل إلى المحفظة', () => {
  const savingsFix = buildTransaction(
    values({ type: 'adjustment', amount: '200', currency: USD, rate: '', pocket: 'savings', direction: 'deposit' }),
    DATE,
  );
  assert.equal(savingsFix.ok, true);
  if (savingsFix.ok) {
    assert.equal(savingsFix.value.type, 'adjustment');
    assert.equal(savingsFix.value.pocket, 'savings');
  }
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

test('المدخرات: الأصل المشترى بكميته (مثل الذهب) يُقبل، والصرف بين الليرة والدولار لا يدخل المدخرات', () => {
  const missingCurrency = buildTransaction(values({ type: 'savings', toAmount: '50' }), DATE);
  assert.deepEqual(missingCurrency, { ok: false, error: 'أدخل عملة المبلغ المستلم' });

  const asWallet = buildTransaction(values({ type: 'savings', toAmount: '50', toCurrency: USD }), DATE);
  assert.deepEqual(asWallet, { ok: false, error: 'للصرف بين الليرة والدولار استخدم «صرف عملة»' });

  const gold = buildTransaction(
    values({ type: 'savings', amount: '500', currency: USD, rate: '159', toAmount: '1', toCurrency: 'ذهب' }),
    DATE,
  );
  assert.equal(gold.ok, true);
  if (gold.ok) {
    assert.equal(gold.value.toAmount, 1);
    assert.equal(gold.value.toCurrency, 'ذهب');
  }
});

test('الإيداع في المدخرات لا يحمل مستلماً، فيُحفظ بلا تحويل', () => {
  const deposit = buildTransaction(values({ type: 'savings', toAmount: '', toCurrency: '' }), DATE);
  assert.equal(deposit.ok, true);
  if (deposit.ok) {
    assert.equal(deposit.value.toAmount, null);
    assert.equal(deposit.value.toCurrency, null);
    assert.equal(deposit.value.direction, 'deposit');
  }
});

test('التصريف بين الليرة والدولار يحتاج المبلغ المستلم وعملة مختلفة، ويحسب سعره من المبلغين', () => {
  const noReceived = buildTransaction(
    values({ type: 'exchange', amount: '61200', toCurrency: USD }),
    DATE,
  );
  assert.deepEqual(noReceived, { ok: false, error: 'أدخل المبلغ الذي استلمته' });

  const sameCurrency = buildTransaction(values({ type: 'exchange', amount: '100', toAmount: '5', toCurrency: BASE_CURRENCY }), DATE);
  assert.deepEqual(sameCurrency, { ok: false, error: 'اختر عملة مختلفة عن عملة ما دفعته' });

  const buy = buildTransaction(values({ type: 'exchange', amount: '61200', toAmount: '400', toCurrency: USD }), DATE);
  assert.equal(buy.ok, true);
  if (buy.ok) {
    assert.equal(buy.value.rate, 153);
    assert.equal(buy.value.toAmount, 400);
    assert.equal(buy.value.toCurrency, USD);
    assert.equal(buy.value.pocket, 'cash');
    assert.equal(buy.value.category, 'تصريف عملة');
  }

  const sell = buildTransaction(
    values({ type: 'exchange', currency: USD, amount: '100', toAmount: '15900', toCurrency: BASE_CURRENCY }),
    DATE,
  );
  assert.equal(sell.ok, true);
  if (sell.ok) assert.equal(sell.value.rate, 159);
});

test('التسوية لا تحتاج سعر صرف حتى بالدولار، وتُحفظ زيادة أو نقصاً دون دخل ولا مصروف', () => {
  const up = buildTransaction(values({ type: 'adjustment', currency: USD, amount: '40', direction: 'deposit', category: '' }), DATE);
  assert.equal(up.ok, true);
  if (up.ok) {
    assert.equal(up.value.rate, null);
    assert.equal(up.value.direction, 'deposit');
    assert.equal(up.value.category, 'تسوية الرصيد');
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
