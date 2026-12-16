import { test } from 'vitest';
import assert from 'node:assert/strict';
import { debtTotals, selectFinanceView } from '../src/lib/view';
import { BASE_CURRENCY, USD } from '../src/lib/finance';
import type { Debt, PlanSettings, Transaction } from '../src/types';

const DEC = '2026-12';
const TODAY = new Date(2026, 11, 15);

function tx(over: Partial<Transaction>): Transaction {
  return {
    id: over.id ?? 't',
    type: 'expense',
    amount: 0,
    currency: BASE_CURRENCY,
    rate: null,
    toAmount: null,
    toCurrency: null,
    category: 'أخرى',
    note: '',
    date: new Date(2026, 11, 5),
    isDebt: false,
    debtId: null,
    debtRole: null,
    isSalary: false,
    salaryUsd: null,
    ...over,
  };
}

function debt(over: Partial<Debt>): Debt {
  return {
    id: 'd',
    direction: 'lent',
    person: 'أحمد',
    amount: 0,
    currency: BASE_CURRENCY,
    rate: null,
    dueDate: null,
    note: '',
    ...over,
  };
}

const plan = (over: Partial<PlanSettings> = {}): PlanSettings => ({
  salaryUsd: 1000,
  fxRate: 159,
  fxDate: '2026-12-15',
  reserve: 0,
  pct: null,
  ...over,
});

test('الراتب المسجّل يُقسَّم على الشهر كاملاً: الميزانية = الراتب × نسبة الصرف', () => {
  const txs = [tx({ id: 's', type: 'income', amount: 1_000_000, category: 'راتب', isSalary: true, rate: 1000, salaryUsd: 1000 })];
  const view = selectFinanceView({ transactions: txs, debts: [], plan: plan(), month: DEC, today: TODAY });

  assert.equal(view.salary.source, 'recorded');
  assert.equal(view.salary.amount, 1_000_000);
  // الافتراضي: الاحتياجات 50% + الرغبات 30% = 80% للصرف، والادخار 20%
  assert.equal(Math.round(view.budget), 800_000);
  assert.equal(Math.round(view.budgetPlan.savingsAmount), 200_000);
  // المسموح يومياً = الميزانية ÷ أيام الشهر كاملة (31)
  assert.ok(view.monthPlan.dailyAllowance !== null);
  assert.ok(Math.abs(view.monthPlan.dailyAllowance - 800_000 / 31) < 1e-6);
});

test('بلا راتب مسجّل يُستخدم المتوقع بسعر الإعدادات للشهر الحالي والقادم فقط', () => {
  const current = selectFinanceView({ transactions: [], debts: [], plan: plan(), month: DEC, today: TODAY });
  assert.equal(current.salary.source, 'expected');
  assert.equal(current.salary.amount, 159_000);
  assert.equal(Math.round(current.budget), 127_200);

  const past = selectFinanceView({ transactions: [], debts: [], plan: plan(), month: '2026-10', today: TODAY });
  assert.equal(past.salary.source, 'none');
  assert.equal(past.budget, 0);
});

test('الراتب المسجّل بسعر قبض أقل يغيّر الميزانية دون تغيير تقدير الإعدادات', () => {
  // قُبض الراتب بسعر 150 بدلاً من تقدير 159
  const txs = [tx({ id: 's', type: 'income', amount: 150_000, isSalary: true, rate: 150, salaryUsd: 1000 })];
  const view = selectFinanceView({ transactions: txs, debts: [], plan: plan(), month: DEC, today: TODAY });
  assert.equal(view.salary.amount, 150_000);
  assert.equal(view.settings.fxRate, 159);
  assert.equal(Math.round(view.budget), 120_000);
});

test('عملية الدولار تُحسب بسعرها المحفوظ لا بسعر الإعدادات', () => {
  const txs = [tx({ id: 'u', type: 'expense', amount: 10, currency: USD, rate: 150 })];
  const view = selectFinanceView({ transactions: txs, debts: [], plan: plan(), month: DEC, today: TODAY });
  assert.equal(view.stats.expense, 1500);
});

test('العملة غير القابلة للتحويل تُستبعد من الإجماليات ويُنبَّه عليها', () => {
  const txs = [tx({ id: 'g', type: 'expense', amount: 1, currency: 'ذهب' }), tx({ id: 'e', amount: 500 })];
  const view = selectFinanceView({ transactions: txs, debts: [], plan: plan(), month: DEC, today: TODAY });
  assert.equal(view.skipped, 1);
  assert.equal(view.stats.expense, 500);
  assert.ok(view.alerts.some((a) => a.level === 'info' && a.title === 'عمليات غير محسوبة'));
});

test('الديون: المتبقي بعد السدادات، والدين المسدَّد يخرج من الإجمالي', () => {
  const debts = [
    debt({ id: 'a', direction: 'lent', amount: 1000, currency: USD, rate: 150 }),
    debt({ id: 'b', direction: 'borrowed', amount: 50_000 }),
    debt({ id: 'c', direction: 'lent', amount: 20_000 }),
  ];
  const txs = [
    // سداد 400 دولار على دين الإقراض الأول
    tx({ id: 'p1', type: 'income', amount: 400, currency: USD, rate: 150, isDebt: true, debtId: 'a', debtRole: 'pay' }),
    // سداد كامل للدين الثالث
    tx({ id: 'p2', type: 'income', amount: 20_000, isDebt: true, debtId: 'c', debtRole: 'pay' }),
  ];
  const view = selectFinanceView({ transactions: txs, debts, plan: plan(), month: DEC, today: TODAY });

  const a = view.debts.find((d) => d.id === 'a');
  assert.ok(a);
  assert.equal(a.remaining, 600);
  // المتبقي 600 دولار يُقيَّم بسعر الإعدادات 159، لا بالسعر القديم المحفوظ 150
  assert.equal(a.remainingBase, 600 * 159);

  const totals = debtTotals(view.debts);
  assert.equal(totals.owedToMe, 600 * 159);
  assert.equal(totals.iOwe, 50_000);
  assert.equal(totals.net, 600 * 159 - 50_000);
});

test('الدين لا يدخل الدخل ولا المصروف في إحصاءات الشهر', () => {
  const txs = [tx({ id: 'd1', type: 'expense', amount: 9_000, isDebt: true, debtId: 'x', debtRole: 'open' })];
  const view = selectFinanceView({ transactions: txs, debts: [], plan: plan(), month: DEC, today: TODAY });
  assert.equal(view.stats.expense, 0);
});

test('دين الدولار يبقى بعملته: السعر المحفوظ القديم لا يُستخدم، والمعادل بسعر الإعدادات الحالي', () => {
  const debts = [debt({ id: 'u', direction: 'borrowed', amount: 80, currency: USD, rate: 150 })];
  const view = selectFinanceView({ transactions: [], debts, plan: plan(), month: DEC, today: TODAY });
  const u = view.debts[0];
  assert.equal(u.amount, 80);
  assert.equal(u.currency, USD);
  assert.equal(u.amountBase, 80 * 159);
  assert.equal(u.remainingBase, 80 * 159);
});
