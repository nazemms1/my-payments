import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  BASE_CURRENCY,
  USD,
  adjustmentFor,
  cashLedger,
  currencyBreakdown,
  exchangeRate,
  holdingsOf,
  monthKeyOf,
  walletBalance,
  walletStatement,
  type Entry,
} from '../src/lib/finance';
import { debtTotalsByCurrency, walletViews, type DebtView } from '../src/lib/view';
import { toTransaction } from '../src/data/converters';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day, 12);
const DEC = '2026-12';

// يوم 5: دخل 150000 ل.س. يوم 6: صرف 61200 ل.س إلى 400 دولار. يوم 8: سداد دين 100 دولار من المحفظة.
// يوم 10: تسوية بزيادة 500 ل.س (مال في البيت لم يُسجَّل)
const INCOME: Entry = { type: 'income', amount: 150_000, currency: BASE_CURRENCY, date: d(2026, 12, 5) };
const EXCHANGE: Entry = {
  type: 'exchange',
  amount: 61_200,
  currency: BASE_CURRENCY,
  toAmount: 400,
  toCurrency: USD,
  rate: 153,
  date: d(2026, 12, 6),
  pocket: 'cash',
  direction: 'deposit',
};
const DEBT_PAY: Entry = {
  type: 'expense',
  amount: 100,
  currency: USD,
  isDebt: true,
  debtRole: 'pay',
  debtId: 'd1',
  pocket: 'cash',
  date: d(2026, 12, 8),
};
const ADJUST: Entry = { type: 'adjustment', amount: 500, currency: BASE_CURRENCY, direction: 'deposit', date: d(2026, 12, 10) };
const ALL: Entry[] = [INCOME, EXCHANGE, DEBT_PAY, ADJUST];

test('الصرف ينقل المال من محفظة إلى أخرى، ولا يلمس المدخرات', () => {
  assert.equal(walletBalance([INCOME, EXCHANGE], BASE_CURRENCY), 88_800);
  assert.equal(walletBalance([INCOME, EXCHANGE], USD), 400);
  assert.deepEqual(holdingsOf([INCOME, EXCHANGE]), {});
});

test('سداد الدين بالدولار يخرج من محفظة الدولار، بعد أن يصل إليها المبلغ المصروف', () => {
  assert.equal(walletBalance(ALL, USD), 300);
  assert.equal(walletBalance(ALL, BASE_CURRENCY), 89_300);
});

test('الصرف والتسوية ليسا دخلاً ولا مصروفاً في الكشف الشهري', () => {
  const rows = currencyBreakdown(ALL, DEC);
  const syp = rows.find((row) => row.currency === BASE_CURRENCY);
  assert.equal(syp?.income, 150_000);
  assert.equal(syp?.expense, 0);
  assert.equal(syp?.saved, 0);
  // الدولار لا يظهر إلا بسداد الدين، والسداد دين لا مصروف
  assert.equal(rows.find((row) => row.currency === USD), undefined);
});

test('الإيداع بالليرة يُحفظ في مدخرات الليرة، لا في مدخرات الدولار', () => {
  const deposit: Entry = { type: 'savings', amount: 30_000, currency: BASE_CURRENCY, direction: 'deposit', date: d(2026, 12, 7) };
  assert.deepEqual(holdingsOf([deposit]), { [BASE_CURRENCY]: 30_000 });
  assert.equal(walletBalance([INCOME, deposit], BASE_CURRENCY), 120_000);
});

test('الكشف يطابق رصيد المحفظة في كل شهر، بما فيه الصرف والتسوية والسداد', () => {
  for (const currency of [BASE_CURRENCY, USD]) {
    for (const key of ['2026-11', DEC, '2027-01']) {
      // رصيد نهاية الشهر هو رصيد المحفظة بعد كل حركة حتى ذلك الشهر
      const upTo = ALL.filter((t) => monthKeyOf(t.date) <= key);
      assert.equal(cashLedger(ALL, key, currency).closing, walletBalance(upTo, currency), `${key} ${currency}`);
    }
  }
  const dec = cashLedger(ALL, DEC, BASE_CURRENCY);
  assert.equal(dec.exchangeOut, 61_200);
  assert.equal(dec.adjustment, 500);
  assert.equal(dec.closing, 89_300);
  const decUsd = cashLedger(ALL, DEC, USD);
  assert.equal(decUsd.exchangeIn, 400);
  assert.equal(decUsd.debtOut, 100);
  assert.equal(decUsd.closing, 300);
  // المرحّل إلى الشهر التالي هو متبقي الشهر السابق، لكل عملة على حدة
  assert.equal(cashLedger(ALL, '2027-01', USD).opening, 300);
  assert.equal(cashLedger(ALL, '2027-01', BASE_CURRENCY).opening, 89_300);
});

test('كشف العملة يعطي الرصيد بعد كل حركة، من أقدم حركة إلى أحدثها', () => {
  const syp = walletStatement(ALL, BASE_CURRENCY);
  assert.deepEqual(
    syp.map((m) => m.kind),
    ['income', 'exchangeOut', 'adjustment'],
  );
  assert.deepEqual(
    syp.map((m) => m.cashAfter),
    [150_000, 88_800, 89_300],
  );

  const usd = walletStatement(ALL, USD);
  assert.deepEqual(
    usd.map((m) => m.kind),
    ['exchangeIn', 'debtOut'],
  );
  assert.deepEqual(
    usd.map((m) => m.cashAfter),
    [400, 300],
  );
});

test('الدفع من المدخرات يُظهر أثره في المدخرات لا في المحفظة', () => {
  const deposit: Entry = { type: 'savings', amount: 30_000, currency: BASE_CURRENCY, direction: 'deposit', date: d(2026, 12, 7) };
  const spent: Entry = { type: 'expense', amount: 500, currency: BASE_CURRENCY, pocket: 'savings', category: 'طعام ومطاعم', date: d(2026, 12, 9) };
  const statement = walletStatement([deposit, spent], BASE_CURRENCY);
  assert.deepEqual(
    statement.map((m) => m.kind),
    ['savingsIn', 'expenseFromSavings'],
  );
  assert.deepEqual(
    statement.map((m) => m.cashAfter),
    [-30_000, -30_000],
  );
  assert.deepEqual(
    statement.map((m) => m.savingsAfter),
    [30_000, 29_500],
  );
});

test('تغيير مصدر سداد الدين ينقل أثره بين المحفظة والمدخرات، والمبلغ يبقى كما هو', () => {
  const deposit: Entry = { type: 'savings', amount: 30_000, currency: BASE_CURRENCY, direction: 'deposit', date: d(2026, 12, 7) };
  const pay = (pocket: 'cash' | 'savings'): Entry => ({
    type: 'expense',
    amount: 500,
    currency: BASE_CURRENCY,
    isDebt: true,
    debtRole: 'pay',
    debtId: 'd2',
    pocket,
    date: d(2026, 12, 9),
  });
  const fromCash = [INCOME, deposit, pay('cash')];
  const fromSavings = [INCOME, deposit, pay('savings')];
  assert.equal(walletBalance(fromCash, BASE_CURRENCY), 119_500);
  assert.equal(walletBalance(fromSavings, BASE_CURRENCY), 120_000);
  assert.equal(holdingsOf(fromCash)[BASE_CURRENCY], 30_000);
  assert.equal(holdingsOf(fromSavings)[BASE_CURRENCY], 29_500);
});

test('تسوية المدخرات تغيّر المدخرات بعملتها ولا تمسّ المحفظة', () => {
  const savingsFix: Entry = { type: 'adjustment', amount: 200, currency: USD, direction: 'deposit', pocket: 'savings', date: d(2026, 12, 3) };
  assert.equal(walletBalance([savingsFix], USD), 0);
  assert.deepEqual(holdingsOf([savingsFix]), { [USD]: 200 });
  assert.deepEqual(
    walletStatement([savingsFix], USD).map((m) => [m.cash, m.savings]),
    [[0, 200]],
  );
});

test('ضبط المحفظة والمدخرات معاً يصحّح الخطأ: 350 في اليد و200 في المدخرات', () => {
  // المسجَّل: دخل 350، ثم أُودع 200 في المدخرات من المحفظة فنقصت المحفظة إلى 150
  const income: Entry = { type: 'income', amount: 350, currency: USD, date: d(2026, 12, 1) };
  const saved: Entry = { type: 'savings', amount: 200, currency: USD, direction: 'deposit', date: d(2026, 12, 2) };
  const recorded = [income, saved];
  const recordedCash = walletBalance(recorded, USD);
  const recordedSavings = holdingsOf(recorded)[USD] ?? 0;
  assert.equal(recordedCash, 150);
  assert.equal(recordedSavings, 200);

  // الفعلي: 350 في المحفظة و200 في المدخرات، فتُسجَّل تسوية للمحفظة فقط
  assert.deepEqual(adjustmentFor(recordedCash, 350), { amount: 200, direction: 'deposit' });
  assert.equal(adjustmentFor(recordedSavings, 200), null);

  const cashFix: Entry = { type: 'adjustment', amount: 200, currency: USD, direction: 'deposit', pocket: 'cash', date: d(2026, 12, 3) };
  const fixed = [...recorded, cashFix];
  assert.equal(walletBalance(fixed, USD), 350);
  assert.equal(holdingsOf(fixed)[USD], 200);
});

test('سعر الصرف الضمني يُحسب من المبلغين بين الليرة والدولار فقط', () => {
  assert.equal(exchangeRate(61_200, BASE_CURRENCY, 400, USD), 153);
  assert.equal(exchangeRate(100, USD, 15_900, BASE_CURRENCY), 159);
  assert.equal(exchangeRate(100, USD, 1, 'ذهب'), null);
});

test('التسوية تحسب الفرق بين الفعلي والمسجَّل، وإن تطابقا فلا تسوية', () => {
  assert.deepEqual(adjustmentFor(1_000, 1_500), { amount: 500, direction: 'deposit' });
  assert.deepEqual(adjustmentFor(1_000, 700), { amount: 300, direction: 'withdraw' });
  assert.equal(adjustmentFor(1_000, 1_000), null);
});

test('تحويل المستند القديم: إيداع بعملة مستلمة من الليرة أو الدولار يصير صرفاً، والذهب يبقى ادخاراً', () => {
  const legacy = toTransaction('old-1', {
    type: 'savings',
    direction: 'deposit',
    amount: 61_200,
    currency: BASE_CURRENCY,
    toAmount: 400,
    toCurrency: USD,
    date: d(2026, 12, 6),
  });
  assert.equal(legacy.type, 'exchange');
  assert.equal(walletBalance([INCOME, legacy], USD), 400);
  assert.equal(walletBalance([INCOME, legacy], BASE_CURRENCY), 88_800);
  assert.deepEqual(holdingsOf([legacy]), {});

  const gold = toTransaction('old-2', {
    type: 'savings',
    direction: 'deposit',
    amount: 500,
    currency: USD,
    toAmount: 1,
    toCurrency: 'ذهب',
    date: d(2026, 12, 6),
  });
  assert.equal(gold.type, 'savings');
  assert.deepEqual(holdingsOf([gold]), { ذهب: 1 });
});

test('ما يملكه المستخدم بكل عملة، والديون بعملتها الأصلية لا بالليرة', () => {
  const debts = [
    { id: 'd1', direction: 'lent', currency: USD, remaining: 600, settled: false },
    { id: 'd2', direction: 'borrowed', currency: BASE_CURRENCY, remaining: 20_000, settled: false },
    { id: 'd3', direction: 'borrowed', currency: USD, remaining: 0, settled: true },
  ] as unknown as DebtView[];
  const holdings = holdingsOf(ALL);

  const wallets = walletViews(ALL, debts, holdings);
  assert.deepEqual(
    wallets.map((w) => w.currency),
    [BASE_CURRENCY, USD],
  );
  assert.equal(wallets[0].cash, 89_300);
  assert.equal(wallets[0].iOwe, 20_000);
  assert.equal(wallets[1].cash, 300);
  assert.equal(wallets[1].owedToMe, 600);
  assert.equal(wallets[1].iOwe, 0);

  assert.deepEqual(debtTotalsByCurrency(debts), [
    { currency: BASE_CURRENCY, owedToMe: 0, iOwe: 20_000, net: -20_000 },
    { currency: USD, owedToMe: 600, iOwe: 0, net: 600 },
  ]);
});
