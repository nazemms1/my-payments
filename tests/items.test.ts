import { test } from 'vitest';
import assert from 'node:assert/strict';
import { cleanItemName, findItem, ITEM_MAX_LENGTH, itemKey, resolveItemName, summarizeItems } from '../src/lib/items';
import { buildTransaction, validateTransaction, valuesFromTransaction, type TransactionFormValues } from '../src/lib/transactionForm';
import { BASE_CURRENCY, USD } from '../src/lib/finance';
import type { Transaction } from '../src/types';

const FX = 159;
const DATE = new Date(2026, 11, 15, 12);

function tx(over: Partial<Transaction>): Transaction {
  return {
    id: 'x',
    type: 'expense',
    amount: 0,
    currency: BASE_CURRENCY,
    rate: null,
    toAmount: null,
    toCurrency: null,
    category: 'مواصلات',
    note: '',
    date: new Date(2026, 11, 5, 12),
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

function values(over: Partial<TransactionFormValues>): TransactionFormValues {
  return {
    type: 'expense',
    amount: '100',
    currency: BASE_CURRENCY,
    rate: '',
    toAmount: '',
    toCurrency: '',
    category: 'مواصلات',
    note: '',
    date: '2026-12-15',
    pocket: 'cash',
    direction: 'deposit',
    item: '',
    ...over,
  };
}

test('تنظيف الاسم: المسافات الزائدة تُزال وتُدمج، والفارغ يبقى فارغاً', () => {
  assert.equal(cleanItemName('  السيارة   الجديدة  '), 'السيارة الجديدة');
  assert.equal(cleanItemName('   '), '');
});

test('مفتاح المقارنة يتجاهل التاء المربوطة والتشكيل', () => {
  assert.equal(itemKey('مدرسة'), itemKey('مدرسه'));
  assert.equal(itemKey('السَّيَّارة'), itemKey('السيارة'));
});

test('الاسم المطابق لمخصص موجود يُحفظ باسمه الأصلي، والجديد يُحفظ كما كُتب', () => {
  const items = summarizeItems([tx({ item: 'مدرسة', amount: 1000 })], '2026-12', FX);
  assert.equal(resolveItemName('  مدرسه ', items), 'مدرسة');
  assert.equal(resolveItemName('الكهرباء', items), 'الكهرباء');
  assert.equal(resolveItemName('   ', items), null);
  assert.equal(findItem('مدرسة', items)?.name, 'مدرسة');
});

test('تجميع المخصص: العدد والإجمالي من كل الأشهر، وإجمال الشهر المعروض على حدة', () => {
  const txs = [
    tx({ id: 'a', item: 'السيارة', amount: 50, currency: USD, rate: 159, date: new Date(2026, 11, 5, 12), category: 'مواصلات' }),
    tx({ id: 'b', item: 'السيارة', amount: 25000, date: new Date(2026, 10, 20, 12), category: 'صيانة' }),
    // العمليات غير المصروفة أو الديون أو بلا مخصص لا تدخل المخصص
    tx({ id: 'c', item: null, amount: 9999 }),
    tx({ id: 'd', type: 'income', item: 'السيارة', amount: 5000 }),
    tx({ id: 'e', isDebt: true, debtRole: 'pay', item: 'السيارة', amount: 7000 }),
  ];

  const items = summarizeItems(txs, '2026-12', FX);
  assert.equal(items.length, 1);
  const [car] = items;
  assert.equal(car.name, 'السيارة');
  assert.equal(car.count, 2);
  assert.equal(car.total, 50 * 159 + 25000);
  assert.equal(car.monthCount, 1);
  assert.equal(car.monthTotal, 50 * 159);
  // التصنيف المقترح من أحدث عملية
  assert.equal(car.lastCategory, 'مواصلات');
});

test('العملة التي لا تُحوَّل تُحسب في العدد، ولا تدخل الإجمالي بالليرة', () => {
  const [gift] = summarizeItems([tx({ item: 'هدايا', amount: 40, currency: 'يورو' })], '2026-12', FX);
  assert.equal(gift.count, 1);
  assert.equal(gift.total, 0);
});

test('المخصص يُحفظ مقصوصاً للمصروف، ويُترك فارغاً للدخل', () => {
  const expense = buildTransaction(values({ item: '  السيارة  ' }), DATE);
  assert.equal(expense.ok && expense.value.item, 'السيارة');

  const income = buildTransaction(values({ type: 'income', category: 'راتب', item: 'السيارة' }), DATE);
  assert.equal(income.ok && income.value.item, null);
});

test('اسم المخصص الطويل يُرفض بخطأ على حقله، والحد نفسه مقبول', () => {
  const errors = validateTransaction(values({ item: 'أ'.repeat(ITEM_MAX_LENGTH + 1) }), DATE);
  assert.deepEqual(errors, [{ field: 'item', message: `اسم المخصص لا يزيد على ${ITEM_MAX_LENGTH} حرفاً` }]);
  assert.equal(validateTransaction(values({ item: 'أ'.repeat(ITEM_MAX_LENGTH) }), DATE).length, 0);
});

test('تعديل عملية داخل مخصص يعرض اسم المخصص في النموذج', () => {
  const form = valuesFromTransaction(tx({ item: 'السيارة' }), FX);
  assert.equal(form.item, 'السيارة');
  assert.equal(valuesFromTransaction(tx({ item: null }), FX).item, '');
});
