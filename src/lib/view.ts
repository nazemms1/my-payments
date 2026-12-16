// طبقة العرض المشتقة: تحوّل العمليات والديون والإعدادات إلى كل ما تحتاجه الشاشات.
// دالة نقية بالكامل، لذلك تُختبر دون واجهة ولا Firebase.
import {
  BASE_CURRENCY,
  FX_DEFAULT,
  allocation,
  budgetPlan,
  cashLedger,
  computeAlerts,
  currenciesIn,
  currencyBreakdown,
  currencyRank,
  debtProgress,
  holdingsOf,
  holdingsValue,
  isActiveLedger,
  monthKeyOf,
  monthPlan,
  monthStats,
  planUsage,
  remainingBase,
  salaryBasis,
  shiftMonth,
  toBase,
  toBaseTransactions,
  walletBalance,
  type Alert,
  type Allocation,
  type BudgetPlan,
  type CashLedger,
  type CurrencyBreakdown,
  type MonthPlan,
  type MonthStats,
  type PlanUsage,
  type SalaryBasis,
} from './finance';
import type { Debt, PlanSettings, Transaction } from '../types';

export const WARN_PCT = 75;
export const DANGER_PCT = 90;
/** عدد الأشهر التي تُحفظ سجلاتها لمتابعة الترحيل عبر الزمن */
export const HISTORY_MONTHS = 12;

/** كشف عملة واحدة عبر آخر اثني عشر شهراً، من الأقدم إلى الأحدث */
export interface CurrencyHistory {
  currency: string;
  months: CashLedger[];
}

/** الإعدادات بعد دمج القيم الافتراضية وقيم المحفوظات القديمة */
export interface EffectiveSettings {
  salaryUsd: number;
  fxRate: number;
  fxDate: string;
  reserve: number;
  pct: Record<string, number> | null;
}

export function effectiveSettings(plan: PlanSettings | null, legacyReserve = 0): EffectiveSettings {
  return {
    salaryUsd: plan?.salaryUsd ?? 0,
    fxRate: plan && plan.fxRate > 0 ? plan.fxRate : FX_DEFAULT.rate,
    fxDate: plan?.fxDate || FX_DEFAULT.date,
    reserve: plan?.reserve ?? legacyReserve,
    pct: plan?.pct ?? null,
  };
}

export interface DebtView extends Debt {
  paid: number;
  remaining: number;
  pct: number;
  settled: boolean;
  daysLeft: number | null;
  /** المبلغ الأصلي بالليرة السورية */
  amountBase: number;
  /** المتبقي بالليرة السورية */
  remainingBase: number;
}

/** ما تملكه بعملة واحدة الآن، بالعملة نفسها: المحفظة والمدخرات والديون المفتوحة */
export interface WalletView {
  currency: string;
  /** رصيد المحفظة الآن، من كل الحركات حتى اليوم */
  cash: number;
  /** المدخرات والمقتنيات بالعملة نفسها */
  savings: number;
  /** ما لك عند الآخرين بهذه العملة ولم يُسدَّد بعد */
  owedToMe: number;
  /** ما عليك للآخرين بهذه العملة ولم يُسدَّد بعد */
  iOwe: number;
}

/** مجموع الديون المفتوحة لكل عملة بعملتها الأصلية، والصافي = لك - عليك */
export interface CurrencyDebtTotals {
  currency: string;
  owedToMe: number;
  iOwe: number;
  net: number;
}

export interface FinanceView {
  month: string;
  prevKey: string;
  today: Date;
  settings: EffectiveSettings;
  /** العمليات بالليرة السورية (ما عدا غير القابلة للتحويل) */
  baseTxs: Transaction[];
  skipped: number;
  stats: MonthStats;
  prevStats: MonthStats;
  /** الشهر لكل عملة على حدة بقيمها الأصلية، ولا يُحوَّل ولا يُدمج */
  breakdown: CurrencyBreakdown[];
  /** تفصيل الشهر السابق لكل عملة، للمقارنة */
  prevBreakdown: CurrencyBreakdown[];
  /** كشف الشهر لكل عملة نشطة، والليرة أولاً. كل كشف يبدأ بالمرحّل ويُرحَّل متبقيه للشهر التالي */
  ledgers: CashLedger[];
  /** آخر اثني عشر شهراً لكل عملة نشطة، لمتابعة الترحيل عبر الأشهر */
  history: CurrencyHistory[];
  /** مفاتيح الأشهر الاثني عشر لـ history، من الأقدم إلى الأحدث */
  historyKeys: string[];
  /** رصيد الليرة السورية بنهاية الشهر، بلا تحويل للدولار، ويُستخدم للاحتياطي */
  wallet: number;
  salary: SalaryBasis;
  recordedSalary: Transaction | null;
  budgetPlan: BudgetPlan;
  /** ميزانية الصرف للشهر، وتساوي صفراً قبل تحديد الراتب */
  budget: number;
  monthPlan: MonthPlan;
  usage: PlanUsage;
  allocation: Allocation | null;
  alerts: Alert[];
  debts: DebtView[];
  holdings: Record<string, number>;
  holdingsTotal: number;
  unvaluedHoldings: string[];
  /** ما يملكه المستخدم بكل عملة نشطة، والليرة أولاً */
  wallets: WalletView[];
}

export interface SelectInput {
  transactions: Transaction[];
  debts: Debt[];
  plan: PlanSettings | null;
  legacyReserve?: number;
  month: string;
  today: Date;
}

export function selectFinanceView({ transactions, debts, plan, legacyReserve = 0, month, today }: SelectInput): FinanceView {
  const settings = effectiveSettings(plan, legacyReserve);
  const { txs: baseTxs, skipped } = toBaseTransactions(transactions, settings.fxRate);

  const stats = monthStats(baseTxs, month, BASE_CURRENCY);
  const prevKey = shiftMonth(month, -1);
  const prevStats = monthStats(baseTxs, prevKey, BASE_CURRENCY);
  // التفصيل من العمليات الأصلية لا المحوّلة، حتى يبقى الدولار دولاراً والليرة ليرة
  const breakdown = currencyBreakdown(transactions, month);
  const prevBreakdown = currencyBreakdown(transactions, prevKey);
  // الكشف النقدي من العمليات الأصلية لكل عملة، فلا يُحوَّل الدولار إلى الليرة ولا يُدمج معها
  const historyKeys = Array.from({ length: HISTORY_MONTHS }, (_, i) => shiftMonth(month, i - (HISTORY_MONTHS - 1)));
  const history: CurrencyHistory[] = currenciesIn(transactions)
    .map((currency) => ({ currency, months: historyKeys.map((key) => cashLedger(transactions, key, currency)) }))
    .filter((item) => item.currency === BASE_CURRENCY || item.months.some(isActiveLedger));
  const ledgers = history.map((item) => item.months[item.months.length - 1]);

  const salary = salaryBasis({
    txs: transactions,
    key: month,
    todayKey: monthKeyOf(today),
    usd: settings.salaryUsd,
    rate: settings.fxRate,
  });
  const recordedSalary = transactions.find((t) => t.isSalary && monthKeyOf(t.date) === month) ?? null;
  const bPlan = budgetPlan({ salary: salary.amount, pctMap: settings.pct });
  const budget = salary.amount > 0 ? bPlan.spendAmount : 0;
  const mPlan = monthPlan({ key: month, today, spent: stats.expense, budget });
  const usage = planUsage({ plan: bPlan, stats });
  const wallet = ledgers.find((ledger) => ledger.currency === BASE_CURRENCY)?.closing ?? 0;

  const debtViews: DebtView[] = debts.map((d) => {
    const progress = debtProgress(d, transactions, today);
    return {
      ...progress,
      amountBase: toBase(progress.amount, progress.currency, settings.fxRate) ?? 0,
      remainingBase: remainingBase(progress, settings.fxRate),
    };
  });

  const alerts = computeAlerts({
    stats,
    plan: mPlan,
    wallet,
    reserve: settings.reserve,
    budget,
    warnPct: WARN_PCT,
    dangerPct: DANGER_PCT,
    debts: debtViews.map((d) => ({
      direction: d.direction,
      person: d.person,
      settled: d.settled,
      daysLeft: d.daysLeft,
      remaining: d.remainingBase,
    })),
    usage,
  });
  if (skipped > 0) {
    alerts.push({
      level: 'info',
      title: 'عمليات غير محسوبة',
      text: `${skipped} عملية بعملة غير الليرة والدولار لم تدخل في الإجماليات.`,
    });
  }

  // المقتنيات من العمليات الأصلية لأن كل عملة تُحسب بقيمتها الأصلية
  const holdings = holdingsOf(transactions);
  const held = holdingsValue(holdings, settings.fxRate);
  const wallets = walletViews(transactions, debtViews, holdings);

  return {
    month,
    prevKey,
    today,
    settings,
    baseTxs,
    skipped,
    stats,
    prevStats,
    breakdown,
    prevBreakdown,
    ledgers,
    history,
    historyKeys,
    wallet,
    salary,
    recordedSalary,
    budgetPlan: bPlan,
    budget,
    monthPlan: mPlan,
    usage,
    allocation: allocation(stats),
    alerts,
    debts: debtViews,
    holdings,
    holdingsTotal: held.total,
    unvaluedHoldings: held.unvalued,
    wallets,
  };
}

/**
 * ما يملكه المستخدم بكل عملة، بقيمها الأصلية. عملة تظهر إن كان لها حركة نقدية أو دين،
 * والليرة تظهر دائماً. العملات التي لا تُحفظ في المحفظة (مثل الذهب) تبقى في المقتنيات فقط.
 */
export function walletViews(transactions: readonly Transaction[], debts: readonly DebtView[], holdings: Record<string, number>): WalletView[] {
  const currencies = currenciesIn(transactions).filter(
    (currency) =>
      currency === BASE_CURRENCY ||
      transactions.some((t) => t.currency === currency) ||
      debts.some((d) => d.currency === currency),
  );
  return currencies.map((currency) => {
    const open = debts.filter((d) => d.currency === currency && !d.settled);
    return {
      currency,
      cash: walletBalance(transactions, currency),
      savings: holdings[currency] ?? 0,
      owedToMe: open.filter((d) => d.direction === 'lent').reduce((s, d) => s + d.remaining, 0),
      iOwe: open.filter((d) => d.direction === 'borrowed').reduce((s, d) => s + d.remaining, 0),
    };
  });
}

/** مجاميع الديون المفتوحة لكل عملة بعملتها الأصلية، مرتبةً بالليرة أولاً ثم الدولار */
export function debtTotalsByCurrency(debts: readonly DebtView[]): CurrencyDebtTotals[] {
  const map = new Map<string, { owedToMe: number; iOwe: number }>();
  for (const d of debts) {
    if (d.settled) continue;
    const entry = map.get(d.currency) ?? { owedToMe: 0, iOwe: 0 };
    if (d.direction === 'lent') entry.owedToMe += d.remaining;
    else entry.iOwe += d.remaining;
    map.set(d.currency, entry);
  }
  return [...map.entries()]
    .sort(([a], [b]) => currencyRank(a) - currencyRank(b) || a.localeCompare(b, 'ar'))
    .map(([currency, { owedToMe, iOwe }]) => ({ currency, owedToMe, iOwe, net: owedToMe - iOwe }));
}

/** مجموع المتبقي من الديون بالليرة السورية، مفصولاً حسب الاتجاه */
export function debtTotals(debts: DebtView[]): { owedToMe: number; iOwe: number; net: number } {
  const open = debts.filter((d) => !d.settled);
  const owedToMe = open.filter((d) => d.direction === 'lent').reduce((s, d) => s + d.remainingBase, 0);
  const iOwe = open.filter((d) => d.direction === 'borrowed').reduce((s, d) => s + d.remainingBase, 0);
  return { owedToMe, iOwe, net: owedToMe - iOwe };
}
