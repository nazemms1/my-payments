import { test } from 'vitest';
import assert from 'node:assert/strict';
import {
  monthKeyOf, shiftMonth, daysBetween, walletBalance, monthStats, holdingsOf,
  monthPlan, debtProgress, computeAlerts, allocation, adviceFor, monthlyTrend,
  compareValues, compareCategories, cashEntryAction,
  toBase, toBaseTransactions, remainingBase, holdingsValue,
  budgetPlan, salaryBasis, itemState, planUsage, BASE_CURRENCY, USD,
} from '../src/lib/finance';

const d = (y, m, day) => new Date(y, m - 1, day, 12);
const TODAY = d(2026, 12, 15);
const KEY = '2026-12';

// ---------- العملة الأساسية ----------

test('التحويل إلى الليرة: الليرة كما هي، والدولار بسعر الصرف، وغير القابل للتحويل null', () => {
  assert.equal(toBase(5000, BASE_CURRENCY, 159), 5000);
  assert.equal(toBase(10, USD, 159), 1590);
  assert.equal(toBase(10, USD, 0), null);
  assert.equal(toBase(3, 'ذهب', 159), null);
});

test('العمليات القديمة بالدولار تُحسب بالسعر الحالي، والجديدة بسعرها المحفوظ، وغير القابل للتحويل يُستبعد', () => {
  const txs = [
    { amount: 100, currency: BASE_CURRENCY, type: 'income' },
    { amount: 10, currency: USD, rate: 150, type: 'expense' },
    { amount: 10, currency: USD, type: 'expense' },
    { amount: 4, currency: 'يورو', type: 'expense' },
  ];
  const { txs: out, skipped } = toBaseTransactions(txs, 160);
  assert.deepEqual(out.map((t) => t.amount), [100, 1500, 1600]);
  assert.equal(skipped, 1);
  assert.ok(out.every((t) => t.currency === BASE_CURRENCY));
});

test('المتبقي من دين بالدولار يُقيَّم بسعر الإعدادات الحالي فقط، ولا يُعتمد سعر محفوظ معه', () => {
  // السعر المحفوظ القديم 159 لا يؤثر، والمعادل يتبع السعر التقديري الحالي 170
  assert.equal(remainingBase({ remaining: 200, currency: USD, rate: 159 }, 170), 34000);
  assert.equal(remainingBase({ remaining: 200, currency: USD }, 170), 34000);
});

test('قيمة المقتنيات: الدولار يُقيَّم، والذهب يُذكر دون قيمة', () => {
  const v = holdingsValue({ [USD]: 100, 'ذهب': 5 }, 159);
  assert.equal(v.total, 15900);
  assert.deepEqual(v.unvalued, ['ذهب']);
});

// ---------- الراتب والتقسيم ----------

test('توزيع الراتب الافتراضي: 1000$ بسعر 159 = 159000، والنسب 50/30/20', () => {
  const salary = 1000 * 159;
  const p = budgetPlan({ salary });
  assert.equal(p.salary, 159000);
  assert.equal(p.totalPct, 100);
  assert.equal(p.unallocatedPct, 0);
  const needs = p.groups.find((g) => g.key === 'needs');
  const wants = p.groups.find((g) => g.key === 'wants');
  assert.equal(needs.pct, 50);
  assert.equal(needs.amount, 79500);
  assert.equal(wants.pct, 30);
  assert.equal(wants.amount, 47700);
  assert.equal(p.savingsAmount, 31800);
  assert.equal(p.spendAmount, 127200); // ميزانية الصرف = الاحتياجات + الرغبات
  assert.equal(p.items.find((i) => i.key === 'إيجار وسكن').amount, 38160);
});

test('نسب مخصصة من الإعدادات: البنود غير المذكورة تأخذ الافتراضي، ويظهر ما لم يُوزَّع', () => {
  const p = budgetPlan({ salary: 1000, pctMap: { 'طعام ومطاعم': 20, 'ادخار': 10 } });
  assert.equal(p.items.find((i) => i.key === 'طعام ومطاعم').amount, 200);
  assert.equal(p.items.find((i) => i.key === 'إيجار وسكن').pct, 24);
  assert.equal(p.savingsAmount, 100);
  assert.equal(p.totalPct, 24 + 20 + 5 + 5 + 3 + 1 + 5 + 3 + 7 + 3 + 12 + 10);
  assert.equal(p.unallocatedPct, 100 - p.totalPct);
});

test('الراتب المعتمد: المسجّل أولاً، ثم آخر راتب سابق، ثم المتوقع للشهر الحالي، ولا شيء للأشهر الماضية', () => {
  const recorded = [{ isSalary: true, amount: 150000, date: d(2026, 12, 1) }];
  assert.deepEqual(salaryBasis({ txs: recorded, key: KEY, todayKey: KEY, usd: 1000, rate: 159 }),
    { amount: 150000, source: 'recorded', fromKey: KEY });
  assert.deepEqual(salaryBasis({ txs: [], key: KEY, todayKey: KEY, usd: 1000, rate: 159 }),
    { amount: 159000, source: 'expected', fromKey: null });
  assert.deepEqual(salaryBasis({ txs: [], key: '2026-11', todayKey: KEY, usd: 1000, rate: 159 }),
    { amount: 0, source: 'none', fromKey: null });
  assert.deepEqual(salaryBasis({ txs: [], key: KEY, todayKey: KEY, usd: 0, rate: 159 }),
    { amount: 0, source: 'none', fromKey: null });
});

test('حالة البند: أقل من 75 تعني مستقر، ثم تحذير، ثم خطر، ثم تجاوز', () => {
  assert.equal(itemState(74, 100), 'ok');
  assert.equal(itemState(75, 100), 'warn');
  assert.equal(itemState(90, 100), 'danger');
  assert.equal(itemState(100, 100), 'over');
  assert.equal(itemState(0, 0), 'none');
  assert.equal(itemState(5, 0), 'over');
});

test('استخدام الخطة: الصرف لكل بند، والمصاريف خارج الخطة، وتجاوز التصنيف', () => {
  const plan = budgetPlan({ salary: 159000 });
  const stats = {
    expense: 19040,
    saved: 10000,
    categories: [
      { name: 'طعام ومطاعم', amount: 9540 },
      { name: 'تسوق', amount: 9000 },
      { name: 'رياضة', amount: 500 }, // ليس بنداً في الخطة
    ],
  };
  const u = planUsage({ plan, stats });
  const food = u.items.find((i) => i.key === 'طعام ومطاعم');
  assert.equal(food.spent, 9540);
  assert.equal(food.usedPct, 50);
  assert.equal(food.state, 'ok');
  assert.equal(u.items.find((i) => i.key === 'تسوق').state, 'over');
  assert.equal(u.items.find((i) => i.key === 'ادخار').spent, 10000);
  assert.equal(u.plannedSpent, 18540);
  assert.equal(u.unplanned, 500);
  assert.equal(u.groups.find((g) => g.key === 'needs').spent, 9540);
});

test('تنبيه مخصص البند عند التجاوز', () => {
  const plan = budgetPlan({ salary: 159000 });
  const stats = { income: 159000, expense: 9000, saved: 0, categories: [{ name: 'تسوق', amount: 9000 }] };
  const usage = planUsage({ plan, stats });
  const alerts = computeAlerts({
    stats, plan: monthPlan({ key: KEY, today: TODAY, spent: 9000, budget: plan.spendAmount }),
    wallet: 50000, budget: plan.spendAmount, debts: [], usage,
  });
  const over = alerts.find((a) => a.title.includes('تسوق'));
  assert.ok(over);
  assert.equal(over.level, 'danger');
});

const txs = [
  { id: '1', type: 'income', amount: 5000, currency: 'ليرة سورية', category: 'راتب', date: d(2026, 12, 1) },
  { id: '2', type: 'expense', amount: 1000, currency: 'ليرة سورية', category: 'إيجار وسكن', date: d(2026, 12, 2) },
  { id: '3', type: 'expense', amount: 400, currency: 'ليرة سورية', category: 'طعام ومطاعم', date: d(2026, 12, 5) },
  { id: '4', type: 'savings', amount: 500, currency: 'ليرة سورية', toAmount: 130, toCurrency: 'دولار', category: 'عملات', date: d(2026, 12, 6) },
  // فتح دين: لا يدخل في الدخل والمصروف ولا يغيّر المحفظة
  { id: '5', type: 'expense', amount: 200, currency: 'ليرة سورية', isDebt: true, debtId: 'D1', debtRole: 'open', date: d(2026, 12, 7) },
  // سداد دين: يمس المحفظة
  { id: '6', type: 'income', amount: 100, currency: 'ليرة سورية', isDebt: true, debtId: 'D2', debtRole: 'pay', date: d(2026, 12, 8) },
  { id: '7', type: 'expense', amount: 60, currency: 'دولار', category: 'تسوق', date: d(2026, 11, 20) },
];

test('تواريخ: مفتاح الشهر وتغيير الشهر والفرق بالأيام', () => {
  assert.equal(monthKeyOf(d(2026, 3, 9)), '2026-03');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2026-12', 2), '2027-02');
  assert.equal(daysBetween(d(2026, 12, 15), d(2026, 12, 22)), 7);
  assert.equal(daysBetween(d(2026, 12, 15), d(2026, 12, 10)), -5);
});

test('رصيد المحفظة: فتح الدين لا يغيّره، وسداده يُخصم، والعملات الأخرى مستبعدة', () => {
  // 5000 - 1000 - 400 - 500 + 100 = 3200 (فتح الدين 200 لا يدخل)
  assert.equal(walletBalance(txs, 'ليرة سورية'), 3200);
  assert.equal(walletBalance(txs, 'دولار'), -60);
});

test('رصيد المحفظة بعد الراتب وشراء العملة وسداد دين من المحفظة', () => {
  const scenario = [
    { type: 'income', amount: 150000, currency: 'ليرة سورية', date: d(2026, 12, 5), isSalary: true },
    { type: 'savings', amount: 61200, currency: 'ليرة سورية', toAmount: 400, toCurrency: 'دولار', date: d(2026, 12, 6) },
    { type: 'expense', amount: 500, currency: 'دولار', rate: 159, isDebt: true, debtId: 'D1', debtRole: 'pay', date: d(2026, 12, 7) },
    // اقتراض 2000 دولار: التزام لا يدخل المحفظة
    { type: 'income', amount: 2000, currency: 'دولار', rate: 159, isDebt: true, debtId: 'D1', debtRole: 'open', date: d(2026, 12, 1) },
  ];
  const base = toBaseTransactions(scenario, 159).txs;
  // 150000 - 61200 - 500*159 = 9300
  assert.equal(walletBalance(base, BASE_CURRENCY), 9300);
});

test('إحصاءات الشهر تستبعد الديون وتحسب المتبقي', () => {
  const s = monthStats(txs, KEY, 'ليرة سورية');
  assert.equal(s.income, 5000);
  assert.equal(s.expense, 1400);
  assert.equal(s.saved, 500);
  assert.equal(s.remaining, 3100);
  assert.equal(s.categories[0].name, 'إيجار وسكن');
  assert.equal(Math.round(s.categories[0].pct), 71);
});

test('المقتنيات بعملاتها: ما أُودع فيها، وفتح الدين لا يدخلها', () => {
  assert.deepEqual(holdingsOf(txs), { 'دولار': 130 });
});

test('التحويل بين المحفظة والمدخرات في الاتجاهين، والدفع من المدخرات', () => {
  const raw = [
    { type: 'income', amount: 150000, currency: BASE_CURRENCY, date: d(2026, 12, 5) },
    // إيداع: 61200 ل.س من المحفظة إلى 400 دولار في المدخرات
    { type: 'savings', amount: 61200, currency: BASE_CURRENCY, toAmount: 400, toCurrency: USD, direction: 'deposit', date: d(2026, 12, 6) },
    // سحب: 100 دولار من المدخرات تُباع بـ 15900 ل.س إلى المحفظة
    { type: 'savings', amount: 100, currency: USD, rate: 159, toAmount: 15900, toCurrency: BASE_CURRENCY, direction: 'withdraw', date: d(2026, 12, 7) },
    // صرف 50 دولار من المدخرات على شيء
    { type: 'expense', amount: 50, currency: USD, rate: 159, category: 'تسوق', pocket: 'savings', date: d(2026, 12, 8) },
  ];
  const base = toBaseTransactions(raw, 159).txs;
  // المحفظة: 150000 - 61200 + 15900، والصرف من المدخرات لا يمسها
  assert.equal(walletBalance(base, BASE_CURRENCY), 104700);
  // المدخرات بالدولار: 400 - 100 - 50
  assert.deepEqual(holdingsOf(raw), { [USD]: 250 });
  // صافي الادخار للشهر: الإيداع ناقص السحب، والصرف من المدخرات مصروف
  const s = monthStats(base, '2026-12', BASE_CURRENCY);
  assert.equal(s.saved, 45300);
  assert.equal(s.expense, 7950);
});

test('خطة الشهر: الصرف اليومي المسموح والمتوقع', () => {
  const p = monthPlan({ key: KEY, today: TODAY, spent: 1400, budget: 4000 });
  assert.equal(p.daysLeft, 17); // من 15 حتى 31 ديسمبر شاملاً اليوم
  assert.equal(p.dailyAllowance, 4000 / 31); // الميزانية على أيام الشهر كاملة
  assert.equal(Math.round(p.projected), Math.round((1400 / 15) * 31));
  assert.equal(Math.round(p.usedPct), 35);
});

test('المسموح يومياً لا يتغير مع الصرف ولا مع الأيام المتبقية', () => {
  const early = monthPlan({ key: KEY, today: TODAY, spent: 0, budget: 4000 });
  const late = monthPlan({ key: KEY, today: TODAY, spent: 3900, budget: 4000 });
  assert.equal(early.dailyAllowance, late.dailyAllowance);
  const lastDay = monthPlan({ key: KEY, today: new Date(2026, 11, 31), spent: 0, budget: 4000 });
  assert.equal(lastDay.dailyAllowance, 4000 / 31);
});

test('شهر ماضٍ: لا يوجد صرف يومي مسموح', () => {
  const p = monthPlan({ key: '2026-11', today: TODAY, spent: 500, budget: 1000 });
  assert.equal(p.dailyAllowance, null);
  assert.equal(p.projected, 500);
});

test('تقدم الدين: المتبقي وحالة السداد', () => {
  const debt = { id: 'D9', direction: 'lent', person: 'أحمد', amount: 500, currency: 'ليرة سورية', dueDate: d(2026, 12, 20) };
  const pays = [
    { debtId: 'D9', debtRole: 'pay', amount: 200 },
    { debtId: 'D9', debtRole: 'open', amount: 500 }, // فتح الدين لا يُحسب كسداد
  ];
  const p = debtProgress(debt, pays, TODAY);
  assert.equal(p.paid, 200);
  assert.equal(p.remaining, 300);
  assert.equal(p.settled, false);
  assert.equal(p.daysLeft, 5);
  const done = debtProgress(debt, [{ debtId: 'D9', debtRole: 'pay', amount: 500 }], TODAY);
  assert.equal(done.settled, true);
});

test('تنبيه المرحلة الخطرة عند 90% من الميزانية', () => {
  const stats = { income: 5000, expense: 3700, saved: 0, categories: [] };
  const plan = monthPlan({ key: KEY, today: TODAY, spent: 3700, budget: 4000 });
  const alerts = computeAlerts({ stats, plan, wallet: 3000, budget: 4000, warnPct: 75, dangerPct: 90, debts: [] });
  assert.equal(alerts[0].level, 'danger');
  assert.match(alerts[0].title, /المرحلة الخطرة/);
});

test('تحذير مبكر عند 75% ثم استقرار', () => {
  const plan = monthPlan({ key: KEY, today: TODAY, spent: 3100, budget: 4000 });
  const warn = computeAlerts({ stats: { income: 0, expense: 3100, saved: 0, categories: [] }, plan, wallet: 9000, budget: 4000, debts: [] });
  assert.equal(warn[0].level, 'warn');

  const calm = computeAlerts({ stats: { income: 5000, expense: 1000, saved: 0, categories: [] }, plan: monthPlan({ key: KEY, today: TODAY, spent: 1000, budget: 4000 }), wallet: 9000, budget: 4000, debts: [] });
  assert.equal(calm.length, 1);
  assert.equal(calm[0].level, 'ok');
});

test('توقع تجاوز الميزانية بالوتيرة الحالية', () => {
  // 2000 صرفت في 15 يوماً => متوقع 4133 بنهاية الشهر وميزانيتنا 4000
  const plan = monthPlan({ key: KEY, today: TODAY, spent: 2000, budget: 4000 });
  const alerts = computeAlerts({ stats: { income: 5000, expense: 2000, saved: 0, categories: [] }, plan, wallet: 5000, budget: 4000, debts: [] });
  assert.ok(alerts.some((a) => a.title.includes('ستتجاوز')));
});

test('الاحتياطي: رصيد أقل من الحد يعطي خطراً', () => {
  const alerts = computeAlerts({
    stats: { income: 0, expense: 0, saved: 0, categories: [] },
    plan: monthPlan({ key: KEY, today: TODAY, spent: 0, budget: 0 }),
    wallet: 800, reserve: 1000, debts: [],
  });
  assert.equal(alerts[0].level, 'danger');
});

test('ديون: دين مستحق متأخر خطر، ودين يستحق قريباً تحذير، ومستحق لي متأخر ملاحظة', () => {
  const debts = [
    { direction: 'borrowed', person: 'خالد', remaining: 300, settled: false, daysLeft: -3 },
    { direction: 'borrowed', person: 'سارة', remaining: 100, settled: false, daysLeft: 4 },
    { direction: 'lent', person: 'محمد', remaining: 250, settled: false, daysLeft: -10 },
  ];
  const alerts = computeAlerts({ stats: { income: 0, expense: 0, saved: 0, categories: [] }, plan: monthPlan({ key: KEY, today: TODAY, spent: 0 }), wallet: 9999, debts });
  const levels = alerts.map((a) => a.level);
  assert.deepEqual(levels, ['danger', 'warn', 'info']);
});

test('توصيات: ادخار منخفض وبند مسيطر', () => {
  const tips = adviceFor({
    income: 5000, expense: 4000, saved: 100, remaining: 900,
    categories: [{ name: 'إيجار وسكن', amount: 2000, pct: 50 }],
  });
  assert.ok(tips.some((t) => t.includes('نسبة ادخارك 2%')));
  assert.ok(tips.some((t) => t.includes('إيجار وسكن تمثل 50%')));
});

test('توزيع الدخل يبقى ضمن 100%', () => {
  const a = allocation({ income: 1000, expense: 900, saved: 300 });
  assert.ok(Math.abs(a.spentPct + a.savedPct + a.restPct - 100) < 0.001);
  assert.equal(allocation({ income: 0, expense: 10, saved: 0 }), null);
});

test('اتجاه ستة أشهر يعيد الترتيب الزمني ويتضمن الادخار', () => {
  const trend = monthlyTrend(txs, KEY, 'ليرة سورية', 6);
  assert.equal(trend.length, 6);
  assert.equal(trend[5].key, '2026-12');
  assert.equal(trend[5].income, 5000);
  assert.equal(trend[5].saved, 500);
});

test('حركة الدين النقدية: إنشاء أو تعديل أو حذف أو لا شيء حسب الاختيار', () => {
  assert.equal(cashEntryAction(false, true), 'create');
  assert.equal(cashEntryAction(true, true), 'update');
  assert.equal(cashEntryAction(true, false), 'delete');
  assert.equal(cashEntryAction(false, false), 'none');
});

test('المقارنة بين قيمتين: الفرق والنسبة، والنسبة غير معرّفة إذا كانت السابقة صفراً', () => {
  assert.deepEqual(compareValues(120, 100), { current: 120, previous: 100, diff: 20, pct: 20 });
  assert.equal(compareValues(80, 100).pct, -20);
  assert.equal(compareValues(50, 0).pct, null);
});

test('مقارنة التصنيفات: تصنيف بلا شهر سابق يظهر بسابقة صفر', () => {
  const rows = compareCategories(txs, KEY, '2026-11', 'ليرة سورية', 6);
  const housing = rows.find((r) => r.name === 'إيجار وسكن');
  assert.equal(housing.current, 1000);
  assert.equal(housing.previous, 0);
  assert.equal(housing.pct, null);
  assert.equal(rows[0].name, 'إيجار وسكن');
});

test('مقارنة التصنيفات: تغيّر تصنيف موجود في الشهرين', () => {
  const list = [
    { type: 'expense', amount: 300, currency: 'ليرة سورية', category: 'مواصلات', date: d(2026, 12, 3) },
    { type: 'expense', amount: 200, currency: 'ليرة سورية', category: 'مواصلات', date: d(2026, 11, 3) },
  ];
  const [row] = compareCategories(list, KEY, '2026-11', 'ليرة سورية');
  assert.equal(row.name, 'مواصلات');
  assert.equal(row.diff, 100);
  assert.equal(row.pct, 50);
});


