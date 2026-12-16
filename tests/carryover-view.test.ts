import { test } from 'vitest';
import assert from 'node:assert/strict';
import { BASE_CURRENCY, USD, cashLedger } from '../src/lib/finance';
import { selectFinanceView } from '../src/lib/view';
import type { PlanSettings, Transaction } from '../src/types';

const DEC = '2026-12';
const TODAY = new Date(2026, 11, 15);
const d = (y: number, m: number, day: number) => new Date(y, m - 1, day, 12);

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

const plan = (): PlanSettings => ({ salaryUsd: 1000, fxRate: 159, fxDate: '2026-12-15', reserve: 0, pct: null });

const MIXED: Transaction[] = [
  tx({ id: 's1', type: 'income', amount: 150_000, category: 'راتب', isSalary: true, date: d(2026, 9, 1) }),
  tx({ id: 'u1', type: 'income', amount: 500, currency: USD, rate: 159, date: d(2026, 10, 3) }),
  tx({ id: 'e1', amount: 12_000, date: d(2026, 10, 9) }),
  tx({ id: 'sv1', type: 'savings', direction: 'deposit', currency: USD, amount: 100, date: d(2026, 10, 12) }),
  tx({ id: 'sv2', type: 'savings', direction: 'withdraw', currency: USD, amount: 40, toAmount: 6_360, toCurrency: BASE_CURRENCY, date: d(2026, 11, 2) }),
  tx({ id: 'd2', type: 'income', amount: 50, currency: USD, isDebt: true, debtId: 'y', debtRole: 'pay', date: d(2026, 12, 1) }),
  tx({ id: 's2', type: 'income', amount: 160_000, category: 'راتب', isSalary: true, date: d(2026, 12, 1) }),
];

test('العرض: الرصيد بنهاية الشهر هو رصيد الليرة دون تحويل، ولكل عملة نشطة كشف وسجل لاثني عشر شهراً', () => {
  const view = selectFinanceView({ transactions: MIXED, debts: [], plan: plan(), month: DEC, today: TODAY });
  assert.equal(view.wallet, cashLedger(MIXED, DEC, BASE_CURRENCY).closing);
  assert.equal(view.ledgers[0].currency, BASE_CURRENCY);
  assert.ok(view.ledgers.some((ledger) => ledger.currency === USD));

  assert.equal(view.historyKeys.length, 12);
  assert.equal(view.historyKeys[0], '2026-01');
  assert.equal(view.historyKeys[11], DEC);

  const usd = view.history.find((item) => item.currency === USD);
  assert.ok(usd);
  assert.equal(usd.months.length, 12);
  assert.equal(usd.months[11].closing, 450);
});

test('العرض: شهر بلا راتب مسجّل يعرض الراتب المرحّل وميزانيته، ولا يظهر كراتب مسجّل', () => {
  const view = selectFinanceView({ transactions: MIXED, debts: [], plan: plan(), month: '2026-11', today: TODAY });
  assert.equal(view.salary.source, 'carried');
  assert.equal(view.salary.fromKey, '2026-09');
  assert.equal(view.recordedSalary, null);
  // الميزانية = الراتب المرحّل × نسبة الصرف الافتراضية 80%
  assert.equal(Math.round(view.budget), 120_000);
});

test('العرض: رصيد الشهر الحالي يبدأ بالمرحّل من الشهر السابق لكل عملة', () => {
  const view = selectFinanceView({ transactions: MIXED, debts: [], plan: plan(), month: DEC, today: TODAY });
  const nov = selectFinanceView({ transactions: MIXED, debts: [], plan: plan(), month: '2026-11', today: TODAY });
  const sypDec = view.ledgers.find((ledger) => ledger.currency === BASE_CURRENCY);
  const sypNov = nov.ledgers.find((ledger) => ledger.currency === BASE_CURRENCY);
  assert.ok(sypDec && sypNov);
  assert.equal(sypDec.opening, sypNov.closing);
});
