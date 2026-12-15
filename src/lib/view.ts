// طبقة العرض المشتقة: تحوّل العمليات والديون والإعدادات إلى كل ما تحتاجه الشاشات.
// دالة نقية بالكامل، لذلك تُختبر دون واجهة ولا Firebase.
import {
  BASE_CURRENCY,
  FX_DEFAULT,
  allocation,
  budgetPlan,
  computeAlerts,
  debtProgress,
  holdingsValue,
  monthKeyOf,
  monthPlan,
  monthStats,
  monthlyTrend,
  planUsage,
  remainingBase,
  salaryBasis,
  holdingsOf,
  shiftMonth,
  toBase,
  toBaseTransactions,
  walletBalance,
  type Alert,
  type Allocation,
  type BudgetPlan,
  type MonthPlan,
  type MonthStats,
  type PlanUsage,
  type SalaryBasis,
  type TrendPoint,
} from './finance';
import type { Debt, PlanSettings, Transaction } from '../types';

export const WARN_PCT = 75;
export const DANGER_PCT = 90;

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
  trend: TrendPoint[];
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
  const trend = monthlyTrend(baseTxs, month, BASE_CURRENCY, 6);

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
  const wallet = walletBalance(baseTxs, BASE_CURRENCY);

  const debtViews: DebtView[] = debts.map((d) => {
    const progress = debtProgress(d, transactions, today);
    return {
      ...progress,
      amountBase: toBase(progress.amount, progress.currency, progress.rate || settings.fxRate) ?? 0,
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

  return {
    month,
    prevKey,
    today,
    settings,
    baseTxs,
    skipped,
    stats,
    prevStats,
    trend,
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
  };
}

/** مجموع المتبقي من الديون بالليرة السورية، مفصولاً حسب الاتجاه */
export function debtTotals(debts: DebtView[]): { owedToMe: number; iOwe: number; net: number } {
  const open = debts.filter((d) => !d.settled);
  const owedToMe = open.filter((d) => d.direction === 'lent').reduce((s, d) => s + d.remainingBase, 0);
  const iOwe = open.filter((d) => d.direction === 'borrowed').reduce((s, d) => s + d.remainingBase, 0);
  return { owedToMe, iOwe, net: owedToMe - iOwe };
}
