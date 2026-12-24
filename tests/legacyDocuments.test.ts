// اختبار انحدار مشترك مع تطبيق الموبايل (legacy_documents_test.dart): مستندات Firestore بشكلها الحقيقي،
// بما فيها القديمة بلا pocket أو direction، تعطي على الويب الأرقام نفسها التي تعطيها على الموبايل.
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { toPlanSettings, toTransaction } from '../src/data/converters';
import { BASE_CURRENCY as SYP, holdingsOf, shiftMonth, USD, walletBalance } from '../src/lib/finance';
import { selectFinanceView } from '../src/lib/view';

const day = (d: number, hour = 12, minute = 0) => new Date(2026, 11, d, hour, minute);

const doc = (type: string, amount: number, currency: string, date: Date, extra: Record<string, unknown> = {}) => ({
  type,
  amount,
  currency,
  date,
  category: 'أخرى',
  note: '',
  rate: null,
  toAmount: null,
  toCurrency: null,
  ...extra,
});

const cash = { pocket: 'cash', direction: 'deposit' };

const DOCS: Record<string, Record<string, unknown>> = {
  // تصريف قديم: حُفظ بنوع savings وعملة مستلمة من المحفظة
  a1: doc('savings', 6_120_000, SYP, day(15), { category: 'عملات', toAmount: 400, toCurrency: USD }),
  // سداد دين من المدخرات
  a2: doc('expense', 100, USD, day(2), { pocket: 'savings', direction: 'deposit', isDebt: true, debtId: 'd2', debtRole: 'pay' }),
  a3: doc('expense', 950_000, SYP, day(15), { ...cash, category: 'مواصلات', item: 'وقود' }),
  a4: doc('expense', 600_000, SYP, day(7), { ...cash, category: 'طعام ومطاعم' }),
  a5: doc('income', 200, USD, day(3), { ...cash, rate: 159 }),
  a6: doc('expense', 750_000, SYP, day(7), { ...cash, category: 'طعام ومطاعم' }),
  // تسوية على المدخرات
  a7: doc('adjustment', 100, USD, day(2), { category: 'تسوية الرصيد', pocket: 'savings', direction: 'deposit' }),
  a8: doc('expense', 700_000, SYP, day(7), cash),
  a9: doc('expense', 1_001_000, SYP, day(9), { ...cash, category: 'مواصلات' }),
  b1: doc('income', 300, USD, day(16), { ...cash, rate: 159 }),
  // مستند دين قديم بلا pocket ولا direction
  b2: doc('expense', 500, USD, day(4), { isDebt: true, debtId: 'd1', debtRole: 'pay' }),
  b3: doc('income', 2000, USD, day(15, 14, 34), { isDebt: true, debtId: 'd1', debtRole: 'open' }),
  b4: doc('expense', 900_000, SYP, day(2), { ...cash, category: 'مواصلات' }),
  b5: doc('income', 15_000_000, SYP, day(5), { category: 'راتب', isSalary: true, rate: 15000, salaryUsd: 1000 }),
  b6: doc('savings', 200, USD, day(16), { ...cash, category: 'ادخار عام', rate: 159 }),
  b7: doc('income', 150, USD, day(6), { ...cash, category: 'دخل إضافي', rate: 159 }),
};

const transactions = Object.entries(DOCS)
  .map(([id, data]) => toTransaction(id, data))
  .sort((a, b) => b.date.getTime() - a.date.getTime());

const viewWith = (plan: Parameters<typeof selectFinanceView>[0]['plan']) =>
  selectFinanceView({ transactions, debts: [], plan, month: '2026-12', today: day(17) });

test('الأنواع القديمة تُقرأ صحيحاً', () => {
  const byId = new Map(transactions.map((t) => [t.id, t]));
  assert.equal(byId.get('a1')?.type, 'exchange');
  assert.equal(byId.get('a7')?.type, 'adjustment');
  assert.equal(byId.get('b3')?.debtRole, 'open');
  assert.equal(byId.get('b2')?.pocket, 'cash');
});

test('رصيد الليرة يطابق الحساب اليدوي: 15,000,000 - 4,901,000 - 6,120,000', () => {
  assert.equal(viewWith(null).wallet, 3_979_000);
  assert.equal(walletBalance(transactions, SYP), 3_979_000);
});

test('الدولار: فتح الدين لا يمسّ المحفظة، والتصريف والتحويل للمدخرات محسوبان', () => {
  // 400 تصريف + 200 + 300 + 150 دخل - 200 للمدخرات - 500 سداد دين
  assert.equal(walletBalance(transactions, USD), 350);
  assert.equal(holdingsOf(transactions)[USD], 200);
});

test('إحصاءات الشهر تستثني الديون وتحوّل الدولار بسعر العملية', () => {
  const view = viewWith(toPlanSettings({ fxDate: '2026-12-15', fxRate: 159, reserve: 20_000, salaryUsd: 0 }));
  assert.equal(view.stats.expense, 4_901_000);
  assert.equal(view.stats.income, 15_000_000 + (200 + 300 + 150) * 159);
});

test('سجل الأشهر اثنا عشر شهراً ينتهي بالشهر المعروض', () => {
  const { historyKeys, prevKey } = viewWith(null);
  assert.equal(historyKeys.length, 12);
  assert.equal(historyKeys[0], '2026-01');
  assert.equal(historyKeys.at(-1), '2026-12');
  assert.equal(prevKey, '2026-11');
  assert.equal(shiftMonth('2026-03', -14), '2025-01');
});
