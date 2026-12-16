// حسابات مالية خالصة: بلا واجهة ولا Firebase، لذلك يمكن اختبارها بسهولة.
import type { DebtDirection, DebtRole, Pocket, SavingsDirection, TxType } from '../types';

const DAY_MS = 24 * 60 * 60 * 1000;

/** الحد الأدنى من حقول العملية التي تحتاجها الحسابات */
export interface Entry {
  type: TxType;
  amount: number;
  currency: string;
  date: Date;
  category?: string;
  isDebt?: boolean;
  toAmount?: number | null;
  toCurrency?: string | null;
  debtId?: string | null;
  debtRole?: DebtRole | null;
  rate?: number | null;
  isSalary?: boolean;
  salaryUsd?: number | null;
  pocket?: Pocket | null;
  direction?: SavingsDirection | null;
}

export interface CategoryTotal {
  name: string;
  amount: number;
  pct: number;
}

export interface MonthStats {
  income: number;
  expense: number;
  saved: number;
  remaining: number;
  categories: CategoryTotal[];
  count: number;
}

export interface MonthPlan {
  daysInMonth: number;
  elapsed: number;
  daysLeft: number;
  current: boolean;
  past: boolean;
  projected: number | null;
  remainingBudget: number | null;
  dailyAllowance: number | null;
  usedPct: number | null;
}

export interface Compare {
  current: number;
  previous: number;
  diff: number;
  pct: number | null;
}

export interface TrendPoint {
  key: string;
  income: number;
  expense: number;
  saved: number;
}

export type AlertLevel = 'danger' | 'warn' | 'info' | 'ok';

export interface Alert {
  level: AlertLevel;
  title: string;
  text: string;
}

export interface DebtAlertInput {
  direction: DebtDirection;
  person: string;
  settled: boolean;
  daysLeft: number | null;
  remaining: number;
}

export interface DebtProgressFields {
  paid: number;
  remaining: number;
  pct: number;
  settled: boolean;
  daysLeft: number | null;
}

export type ItemState = 'none' | 'ok' | 'warn' | 'danger' | 'over';
export type PlanGroupKey = 'needs' | 'wants' | 'savings';
/** recorded: مسجّل لهذا الشهر، carried: آخر راتب مسجّل قبله، expected: تقدير من الإعدادات، none: لا راتب */
export type SalarySource = 'recorded' | 'carried' | 'expected' | 'none';

export interface PlanItemDef {
  key: string;
  pct: number;
}

export interface PlanGroupDef {
  key: PlanGroupKey;
  label: string;
  items: PlanItemDef[];
}

export interface BudgetItem {
  key: string;
  group: PlanGroupKey;
  pct: number;
  amount: number;
}

export interface BudgetGroup {
  key: PlanGroupKey;
  label: string;
  items: BudgetItem[];
  pct: number;
  amount: number;
}

export interface BudgetPlan {
  salary: number;
  groups: BudgetGroup[];
  items: BudgetItem[];
  totalPct: number;
  unallocatedPct: number;
  spendPct: number;
  /** ميزانية الصرف للشهر: الاحتياجات والرغبات معاً */
  spendAmount: number;
  savingsAmount: number;
}

export interface UsageItem extends BudgetItem {
  spent: number;
  remaining: number;
  usedPct: number | null;
  state: ItemState;
}

export interface UsageGroup {
  key: PlanGroupKey;
  label: string;
  amount: number;
  spent: number;
  remaining: number;
  usedPct: number | null;
  state: ItemState;
}

export interface PlanUsage {
  items: UsageItem[];
  groups: UsageGroup[];
  plannedSpent: number;
  unplanned: number;
}

export interface SalaryBasis {
  amount: number;
  source: SalarySource;
  /** الشهر الذي أُخذ منه الراتب: الشهر نفسه إن كان مسجّلاً، أو آخر شهر سُجّل فيه راتب */
  fromKey: string | null;
}

export interface Allocation {
  spentPct: number;
  savedPct: number;
  restPct: number;
}

export interface AlertsInput {
  stats: MonthStats;
  plan: MonthPlan;
  wallet: number;
  reserve?: number;
  budget?: number;
  warnPct?: number;
  dangerPct?: number;
  debts?: DebtAlertInput[];
  usage?: PlanUsage | null;
}

const moneyFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
export const formatMoney = (n: number): string => moneyFmt.format(Number(n) || 0);

const sumBy = <T>(list: readonly T[], pick: (x: T) => number | null | undefined): number =>
  list.reduce((s, x) => s + (Number(pick(x)) || 0), 0);

const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));

// ---------- التواريخ ----------

export function monthKeyOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** ينقل مفتاح الشهر (YYYY-MM) بعدد من الأشهر */
export function shiftMonth(key: string, delta: number): string {
  const [y, m] = key.split('-').map(Number);
  return monthKeyOf(new Date(y, m - 1 + delta, 1));
}

/** عدد الأيام بين تاريخين، موجب إذا كان `to` بعد `from` */
export function daysBetween(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.round((b - a) / DAY_MS);
}

// ---------- المحفظة والإحصاءات ----------

/**
 * رصيد المحفظة (النقد المتاح) لعملة، من العمليات بعد تحويلها إلى الليرة:
 * - الدخل يزيد الرصيد، والمصروف يُنقصه إلا إن دُفع من المدخرات.
 * - الإيداع في المدخرات يُنقص المحفظة، والسحب من المدخرات يزيدها بما استُلم منه.
 * - فتح الدين لا يغيّر الرصيد، وما يُدفع من الدين يُحسب عند السداد.
 */
export function walletBalance(txs: readonly Entry[], currency: string): number {
  return txs.reduce((sum, t) => sum + cashDelta(t, currency), 0);
}

/** هل العملة تُحفظ في محفظة نقدية؟ الليرة والدولار. غيرهما (مثل الذهب) أصل يُقتنى */
export function isWalletCurrency(currency: string): boolean {
  return currency === BASE_CURRENCY || currency === USD;
}

/**
 * أثر العملة في المحفظة (النقد) بعملتها: موجب يزيد الرصيد، وسالب ينقصه، وصفر إن لم تمسّ المحفظة.
 * كل ما يحسب الرصيد والكشف والسجل يمرّ من هنا، فتبقى الأرقام متطابقة.
 */
export function cashDelta(t: Entry, currency: string): number {
  if (t.isDebt && t.debtRole === 'open') return 0;
  const amount = Number(t.amount) || 0;
  const received = Number(t.toAmount) || 0;
  if (t.type === 'exchange') {
    return (t.currency === currency ? -amount : 0) + (t.toCurrency === currency ? received : 0);
  }
  if (t.type === 'adjustment') {
    // تسوية المدخرات تمسّ المدخرات فقط، لا المحفظة
    if (t.currency !== currency || t.pocket === 'savings') return 0;
    return t.direction === 'withdraw' ? -amount : amount;
  }
  if (t.type === 'savings') {
    if (t.direction === 'withdraw') return t.toCurrency === currency ? received : 0;
    return t.currency === currency ? -amount : 0;
  }
  if (t.currency !== currency || t.pocket === 'savings') return 0;
  return t.type === 'income' ? amount : -amount;
}

/**
 * أثر الحركة في المقتنيات، مفتاحه العملة أو الأصل بكميته. الإيداع يحفظ المبلغ بعملته،
 * إلا إن اشتُري به أصل آخر (مثل الذهب) فيُحفظ الأصل. المصروف من المدخرات ينقصها.
 */
export function holdingDeltas(t: Entry): Record<string, number> {
  const out: Record<string, number> = {};
  if (t.isDebt && t.debtRole === 'open') return out;
  const add = (key: string, delta: number) => {
    out[key] = (out[key] || 0) + delta;
  };
  const amount = Number(t.amount) || 0;
  const received = Number(t.toAmount) || 0;
  if (t.type === 'savings') {
    if (t.direction === 'withdraw') add(t.currency, -amount);
    else if (t.toCurrency && t.toCurrency !== t.currency) {
      if (received > 0) add(t.toCurrency, received);
    } else add(t.currency, amount);
  } else if (t.type === 'expense' && t.pocket === 'savings') {
    add(t.currency, -amount);
  } else if (t.type === 'adjustment' && t.pocket === 'savings') {
    // تسوية المدخرات تغيّر المدخرات بعملتها، ولا تمسّ المحفظة
    add(t.currency, t.direction === 'withdraw' ? -amount : amount);
  }
  return out;
}

/** نوع الحركة بالنسبة لعملة، أو null إن لم تمسّ هذه العملة محفظتها ولا مدخراتها */
export type MovementKind =
  | 'income'
  | 'expense'
  | 'debtIn'
  | 'debtOut'
  | 'savingsIn'
  | 'savingsOut'
  | 'exchangeIn'
  | 'exchangeOut'
  | 'adjustment'
  | 'expenseFromSavings';

export function movementKindOf(t: Entry, currency: string): MovementKind | null {
  if (t.isDebt && t.debtRole === 'open') return null;
  if (t.type === 'exchange') {
    if (t.currency === currency) return 'exchangeOut';
    return t.toCurrency === currency ? 'exchangeIn' : null;
  }
  if (t.type === 'adjustment') return t.currency === currency ? 'adjustment' : null;
  if (t.type === 'savings') return t.direction === 'withdraw' ? 'savingsOut' : 'savingsIn';
  if (t.type === 'expense' && t.pocket === 'savings') return 'expenseFromSavings';
  if (t.type === 'income') return t.isDebt ? 'debtIn' : 'income';
  return t.isDebt ? 'debtOut' : 'expense';
}

/** سعر الصرف الضمني (ل.س لكل دولار) من تصريف بين الليرة والدولار، وإلا null */
export function exchangeRate(amount: number, currency: string, toAmount: number, toCurrency: string): number | null {
  if (!(amount > 0) || !(toAmount > 0)) return null;
  if (currency === USD && toCurrency === BASE_CURRENCY) return toAmount / amount;
  if (currency === BASE_CURRENCY && toCurrency === USD) return amount / toAmount;
  return null;
}

/** الفرق بين الرصيد المسجَّل والفعلي: زيادة أو نقص، وإن تساويا فلا تسوية */
export function adjustmentFor(recorded: number, actual: number): { amount: number; direction: SavingsDirection } | null {
  const diff = Math.round((actual - recorded) * 100) / 100;
  if (!Number.isFinite(diff) || diff === 0) return null;
  return { amount: Math.abs(diff), direction: diff > 0 ? 'deposit' : 'withdraw' };
}

/** حركة في كشف عملة: أثرها في المحفظة والمدخرات، والرصيد بعدها */
export interface WalletMovement<T extends Entry = Entry> {
  entry: T;
  kind: MovementKind;
  cash: number;
  savings: number;
  cashAfter: number;
  savingsAfter: number;
}

/**
 * كشف عملة كاملاً من أقدم حركة إلى أحدثها: كل حركة تمسّ المحفظة أو المدخرات بهذه العملة،
 * ومعها رصيد المحفظة والمدخرات بعدها.
 */
export function walletStatement<T extends Entry>(txs: readonly T[], currency: string): WalletMovement<T>[] {
  const ordered = txs
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => a.entry.date.getTime() - b.entry.date.getTime() || a.index - b.index)
    .map((item) => item.entry);

  let cashAfter = 0;
  let savingsAfter = 0;
  const out: WalletMovement<T>[] = [];
  for (const entry of ordered) {
    const kind = movementKindOf(entry, currency);
    if (!kind) continue;
    const cash = cashDelta(entry, currency);
    const savings = holdingDeltas(entry)[currency] ?? 0;
    if (cash === 0 && savings === 0) continue;
    cashAfter += cash;
    savingsAfter += savings;
    out.push({ entry, kind, cash, savings, cashAfter, savingsAfter });
  }
  return out;
}

/**
 * المقتنيات بعملاتها الأصلية (لا بالليرة): ما أُودع فيها ناقص ما سُحب منها أو صُرف منها.
 * تُحسب من العمليات الأصلية لأن قيمتها بالعملة نفسها، لا بعد تحويلها.
 */
export function holdingsOf(txs: readonly Entry[]): Record<string, number> {
  const holdings: Record<string, number> = {};
  for (const t of txs) {
    for (const [key, delta] of Object.entries(holdingDeltas(t))) {
      holdings[key] = (holdings[key] || 0) + delta;
    }
  }
  return holdings;
}

/** ترتيب العملات: الليرة السورية أولاً ثم الدولار ثم غيرهما */
export function currencyRank(currency: string): number {
  return currency === BASE_CURRENCY ? 0 : currency === USD ? 1 : 2;
}

/** كل العملات الواردة في العمليات، مرتبةً، والليرة السورية موجودة دائماً */
export function currenciesIn(txs: readonly Entry[]): string[] {
  const set = new Set<string>([BASE_CURRENCY]);
  for (const t of txs) {
    set.add(t.currency);
    if (t.toCurrency) set.add(t.toCurrency);
  }
  return [...set].sort((a, b) => currencyRank(a) - currencyRank(b) || a.localeCompare(b, 'ar'));
}

/**
 * الكشف النقدي لعملة في شهر: يبدأ بالمرحّل من الشهر السابق، ثم حركة الشهر، وينتهي بالمتبقي
 * الذي ينتقل تلقائياً إلى الشهر التالي. المتبقي يساوي رصيد المحفظة بنهاية الشهر بالضبط،
 * لأن كل حركة تُصنَّف هنا بالقواعد نفسها التي يحسب بها walletBalance.
 */
export interface CashLedger {
  key: string;
  currency: string;
  /** المرحّل: رصيد المحفظة قبل بداية الشهر */
  opening: number;
  income: number;
  expense: number;
  /** سداد ديون لك وصل نقداً */
  debtIn: number;
  /** سداد ديون عليك خرج نقداً */
  debtOut: number;
  /** ما نُقل من المحفظة إلى المدخرات */
  savingsIn: number;
  /** ما نُقل من المدخرات إلى المحفظة بالعملة نفسها */
  savingsOut: number;
  /** صرف من عملة أخرى وصل إلى المحفظة بهذه العملة */
  exchangeIn: number;
  /** صرف إلى عملة أخرى خرج من المحفظة بهذه العملة */
  exchangeOut: number;
  /** تسوية الرصيد بالصافي: موجب زيادة، وسالب نقص */
  adjustment: number;
  /** المتبقي بنهاية الشهر، وهو المرحّل إلى الشهر التالي */
  closing: number;
}

export function cashLedger(txs: readonly Entry[], key: string, currency: string): CashLedger {
  const opening = walletBalance(
    txs.filter((t) => monthKeyOf(t.date) < key),
    currency,
  );
  const ledger: CashLedger = {
    key,
    currency,
    opening,
    income: 0,
    expense: 0,
    debtIn: 0,
    debtOut: 0,
    savingsIn: 0,
    savingsOut: 0,
    exchangeIn: 0,
    exchangeOut: 0,
    adjustment: 0,
    closing: opening,
  };

  for (const t of txs) {
    if (monthKeyOf(t.date) !== key) continue;
    const kind = movementKindOf(t, currency);
    if (!kind) continue;
    // كل حركة تُصنَّف بنوعها، ومقدارها أثرها في المحفظة نفسها، فيبقى الكشف مطابقاً لرصيد المحفظة
    const cash = cashDelta(t, currency);
    switch (kind) {
      case 'income':
        ledger.income += cash;
        break;
      case 'expense':
        ledger.expense -= cash;
        break;
      case 'debtIn':
        ledger.debtIn += cash;
        break;
      case 'debtOut':
        ledger.debtOut -= cash;
        break;
      case 'savingsIn':
        ledger.savingsIn -= cash;
        break;
      case 'savingsOut':
        ledger.savingsOut += cash;
        break;
      case 'exchangeIn':
        ledger.exchangeIn += cash;
        break;
      case 'exchangeOut':
        ledger.exchangeOut -= cash;
        break;
      case 'adjustment':
        ledger.adjustment += cash;
        break;
      case 'expenseFromSavings':
        // الدفع من المدخرات لا يمسّ المحفظة
        break;
    }
  }

  ledger.closing =
    opening +
    ledger.income -
    ledger.expense +
    ledger.debtIn -
    ledger.debtOut -
    ledger.savingsIn +
    ledger.savingsOut +
    ledger.exchangeIn -
    ledger.exchangeOut +
    ledger.adjustment;
  return ledger;
}

/** هل في الكشف رصيد مرحّل أو أي حركة؟ لإخفاء العملات الفارغة */
export function isActiveLedger(ledger: CashLedger): boolean {
  return [
    ledger.opening,
    ledger.income,
    ledger.expense,
    ledger.debtIn,
    ledger.debtOut,
    ledger.savingsIn,
    ledger.savingsOut,
    ledger.exchangeIn,
    ledger.exchangeOut,
    ledger.adjustment,
  ].some((value) => value !== 0);
}

/** إحصاءات شهر محدد لعملة محددة. الديون مستبعدة لأنها ليست دخلاً ولا مصروفاً */
export function monthStats(txs: readonly Entry[], key: string, currency: string): MonthStats {
  const list = txs.filter((t) => t.currency === currency && monthKeyOf(t.date) === key);
  const incomeList = list.filter((t) => t.type === 'income' && !t.isDebt);
  const expenseList = list.filter((t) => t.type === 'expense' && !t.isDebt);
  const savingsList = list.filter((t) => t.type === 'savings' && !t.isDebt);

  const income = sumBy(incomeList, (t) => t.amount);
  const expense = sumBy(expenseList, (t) => t.amount);
  // المدخرات الصافية للشهر: الإيداع يزيدها، والسحب منها (إلى المحفظة) ينقصها
  const saved = sumBy(savingsList, (t) => (t.direction === 'withdraw' ? -(Number(t.toAmount) || 0) : t.amount));

  const byCategory = new Map<string, number>();
  for (const t of expenseList) {
    const name = t.category || 'أخرى';
    byCategory.set(name, (byCategory.get(name) || 0) + Number(t.amount));
  }
  const categories: CategoryTotal[] = [...byCategory.entries()]
    .map(([name, amount]) => ({ name, amount, pct: expense > 0 ? (amount / expense) * 100 : 0 }))
    .sort((a, b) => b.amount - a.amount);

  return { income, expense, saved, remaining: income - expense - saved, categories, count: list.length };
}

/** تفصيل الشهر لعملة واحدة بقيمها الأصلية. لا يُحوَّل شيء ولا يُدمج مع عملة أخرى */
export interface CurrencyBreakdown {
  currency: string;
  income: number;
  expense: number;
  /** صافي المدخرات بهذه العملة: الإيداع يزيدها، والسحب منها ينقصها */
  saved: number;
  /** الدخل ناقص المصاريف والمدخرات بهذه العملة */
  remaining: number;
  count: number;
  categories: CategoryTotal[];
}

/**
 * تفصيل الشهر لكل عملة على حدة، بقيمها الأصلية. الديون مستبعدة كما في الإحصاءات.
 * الترتيب: الليرة السورية أولاً ثم الدولار ثم غيرهما.
 */
export function currencyBreakdown(txs: readonly Entry[], key: string): CurrencyBreakdown[] {
  const groups = new Map<
    string,
    { income: number; expense: number; saved: number; count: number; byCategory: Map<string, number> }
  >();

  for (const t of txs) {
    // التصريف والتسوية ليسا دخلاً ولا مصروفاً ولا مدخرات
    if (t.isDebt || monthKeyOf(t.date) !== key || t.type === 'exchange' || t.type === 'adjustment') continue;
    let group = groups.get(t.currency);
    if (!group) {
      group = { income: 0, expense: 0, saved: 0, count: 0, byCategory: new Map() };
      groups.set(t.currency, group);
    }

    const amount = Number(t.amount) || 0;
    group.count += 1;
    if (t.type === 'income') {
      group.income += amount;
    } else if (t.type === 'expense') {
      group.expense += amount;
      const name = t.category || 'أخرى';
      group.byCategory.set(name, (group.byCategory.get(name) || 0) + amount);
    } else {
      // المدخرات بعملتها: المبلغ المستلم بالليرة عند السحب لا يدخل هنا
      group.saved += t.direction === 'withdraw' ? -amount : amount;
    }
  }

  return [...groups.entries()]
    .sort(([a], [b]) => currencyRank(a) - currencyRank(b) || a.localeCompare(b, 'ar'))
    .map(([currency, group]) => ({
      currency,
      income: group.income,
      expense: group.expense,
      saved: group.saved,
      remaining: group.income - group.expense - group.saved,
      count: group.count,
      categories: [...group.byCategory.entries()]
        .map(([name, amount]) => ({ name, amount, pct: group.expense > 0 ? (amount / group.expense) * 100 : 0 }))
        .sort((a, b) => b.amount - a.amount),
    }));
}

/**
 * خطة الشهر: الصرف اليومي المسموح، والأيام المتبقية، والمتوقع بنهاية الشهر.
 * المسموح يومياً = ميزانية الصرف مقسومة على أيام الشهر كاملة، فيبقى ثابتاً طوال الشهر.
 */
export function monthPlan({ key, today, spent, budget = 0 }: { key: string; today: Date; spent: number; budget?: number }): MonthPlan {
  const [y, m] = key.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const todayKey = monthKeyOf(today);
  const current = key === todayKey;
  const past = key < todayKey;

  const elapsed = current ? today.getDate() : past ? daysInMonth : 0;
  const daysLeft = current ? daysInMonth - today.getDate() + 1 : 0; // يشمل اليوم
  const projected = elapsed > 0 ? (current ? (spent / elapsed) * daysInMonth : spent) : null;
  const remainingBudget = budget > 0 ? budget - spent : null;
  const dailyAllowance = current && budget > 0 ? budget / daysInMonth : null;
  const usedPct = budget > 0 ? (spent / budget) * 100 : null;

  return { daysInMonth, elapsed, daysLeft, current, past, projected, remainingBudget, dailyAllowance, usedPct };
}

// ---------- الديون ----------

/** تقدم الدين: المدفوع من عمليات السداد، والمتبقي، وأيام الاستحقاق */
export function debtProgress<D extends { id: string; amount: number; dueDate: Date | null }>(
  debt: D,
  txs: readonly Entry[],
  today: Date,
): D & DebtProgressFields {
  const paid = sumBy(
    txs.filter((t) => t.debtId === debt.id && t.debtRole === 'pay'),
    (t) => t.amount,
  );
  const remaining = Math.max(0, debt.amount - paid);
  const pct = debt.amount > 0 ? Math.min(100, (paid / debt.amount) * 100) : 0;
  const daysLeft = debt.dueDate ? daysBetween(today, debt.dueDate) : null;
  return { ...debt, paid, remaining, pct, settled: remaining < 0.005, daysLeft };
}

/** ماذا يحدث لحركة الدين النقدية عند الحفظ: إنشاء، أو تعديل لحركة موجودة، أو حذفها، أو لا شيء */
export function cashEntryAction(hasOpenEntry: boolean, moveCash: boolean): 'create' | 'update' | 'delete' | 'none' {
  if (moveCash) return hasOpenEntry ? 'update' : 'create';
  return hasOpenEntry ? 'delete' : 'none';
}

// ---------- التنبيهات ----------

export const LEVEL_ORDER: Record<AlertLevel, number> = { danger: 0, warn: 1, info: 2, ok: 3 };

/** قائمة تنبيهات مرتبة من الأخطر إلى الأقل */
export function computeAlerts({
  stats,
  plan,
  wallet,
  reserve = 0,
  budget = 0,
  warnPct = 75,
  dangerPct = 90,
  debts = [],
  usage = null,
}: AlertsInput): Alert[] {
  const alerts: Alert[] = [];

  // 1) الإنفاق مقابل الميزانية، أو مقابل الدخل إن لم تُحدد ميزانية
  const base = budget > 0 ? budget : stats.income;
  const basis = budget > 0 ? 'الميزانية' : 'دخل الشهر';
  if (base > 0) {
    const pct = (stats.expense / base) * 100;
    if (pct >= 100) {
      alerts.push({
        level: 'danger',
        title: `تجاوزت ${basis}`,
        text: `صرفت ${formatMoney(stats.expense)} من أصل ${formatMoney(base)}.`,
      });
    } else if (pct >= dangerPct) {
      alerts.push({
        level: 'danger',
        title: 'وصلت إلى المرحلة الخطرة',
        text: `استهلكت ${Math.floor(pct)}% من ${basis}، والمتبقي ${formatMoney(base - stats.expense)}.`,
      });
    } else if (pct >= warnPct) {
      alerts.push({
        level: 'warn',
        title: 'اقتربت من الحد',
        text: `استهلكت ${Math.floor(pct)}% من ${basis}. خفف المصاريف غير الضرورية.`,
      });
    }

    // توقع بنهاية الشهر بالوتيرة الحالية
    if (plan.current && budget > 0 && plan.projected !== null && plan.projected > budget && pct < 100) {
      alerts.push({
        level: 'warn',
        title: 'بوتيرتك الحالية ستتجاوز الميزانية',
        text: `متوقع أن تصل المصاريف إلى ${formatMoney(plan.projected)} بنهاية الشهر.`,
      });
    }
  }

  // 2) مخصصات بنود الراتب: تجاوز البند، ثم الاقتراب منه
  if (usage) {
    const spending = usage.items.filter((i) => i.key !== SAVINGS_KEY);
    for (const i of spending.filter((x) => x.state === 'over').slice(0, 3)) {
      alerts.push({
        level: 'danger',
        title: `تجاوزت مخصص ${i.key}`,
        text: `صرفت ${formatMoney(i.spent)} من أصل ${formatMoney(i.amount)} مخصصة له هذا الشهر.`,
      });
    }
    for (const i of spending.filter((x) => x.state === 'danger').slice(0, 2)) {
      alerts.push({ level: 'warn', title: `اقتربت من مخصص ${i.key}`, text: `استهلكت ${Math.floor(i.usedPct ?? 0)}% منه.` });
    }
  }

  // 3) الاحتياطي
  if (reserve > 0) {
    if (wallet < reserve) {
      alerts.push({
        level: 'danger',
        title: 'الرصيد دون الاحتياطي',
        text: `رصيدك ${formatMoney(wallet)} والحد الأدنى للاحتياطي ${formatMoney(reserve)}.`,
      });
    } else if (wallet < reserve * 1.2) {
      alerts.push({
        level: 'warn',
        title: 'الرصيد يقترب من الاحتياطي',
        text: `رصيدك ${formatMoney(wallet)} قريب من الحد الأدنى ${formatMoney(reserve)}.`,
      });
    }
  }

  // 4) الديون المستحقة
  for (const d of debts) {
    if (d.settled || d.daysLeft === null) continue;
    if (d.direction === 'borrowed') {
      if (d.daysLeft < 0) {
        alerts.push({ level: 'danger', title: `دين متأخر: ${d.person}`, text: `تجاوز موعد السداد بـ ${-d.daysLeft} يوم. المتبقي ${formatMoney(d.remaining)}.` });
      } else if (d.daysLeft <= 7) {
        const when = d.daysLeft === 0 ? 'اليوم' : `خلال ${d.daysLeft} يوم`;
        alerts.push({ level: 'warn', title: `دين يستحق قريباً: ${d.person}`, text: `يستحق ${when}. المتبقي ${formatMoney(d.remaining)}.` });
      }
    } else if (d.daysLeft < 0) {
      alerts.push({ level: 'info', title: `مستحق لك متأخر: ${d.person}`, text: `المتبقي ${formatMoney(d.remaining)}.` });
    }
  }

  // 5) ملاحظات عامة
  if (stats.income === 0 && stats.expense > 0 && budget === 0) {
    alerts.push({ level: 'info', title: 'لا يوجد دخل مسجّل', text: 'أضف دخل الشهر لتظهر نسب الإنفاق بدقة.' });
  }

  if (!alerts.some((a) => a.level === 'danger' || a.level === 'warn')) {
    alerts.push({ level: 'ok', title: 'وضعك المالي مستقر', text: 'مصاريفك ضمن الحدود المحددة.' });
  }

  return alerts.sort((a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level]);
}

// ---------- توصيات لإدارة الأموال ----------

export function adviceFor(stats: MonthStats): string[] {
  const tips: string[] = [];
  if (stats.income > 0) {
    const savingsRate = (stats.saved / stats.income) * 100;
    if (savingsRate < 10) {
      tips.push(`نسبة ادخارك ${Math.round(savingsRate)}% من الدخل. الهدف المقترح 10% على الأقل.`);
    } else {
      tips.push(`ممتاز، ادخرت ${Math.round(savingsRate)}% من دخلك هذا الشهر.`);
    }
    if (stats.expense > stats.income) {
      tips.push('مصاريفك تجاوزت دخلك هذا الشهر. راجع أكبر البنود أدناه.');
    }
    if (stats.remaining > 0) {
      tips.push(`المتبقي من الدخل ${formatMoney(stats.remaining)}. يمكنك تحويله إلى المدخرات.`);
    }
  }
  const top = stats.categories[0];
  if (top && top.pct >= 35) {
    tips.push(`${top.name} تمثل ${Math.round(top.pct)}% من مصاريفك، وهي أكبر مجال للتوفير.`);
  }
  return tips;
}

/** توزيع الدخل: نسبة الصرف والادخار والمتبقي، ومجموعها 100% */
export function allocation(stats: MonthStats): Allocation | null {
  if (stats.income <= 0) return null;
  let spentPct = clamp((stats.expense / stats.income) * 100, 0, 100);
  let savedPct = clamp((stats.saved / stats.income) * 100, 0, 100);
  const total = spentPct + savedPct;
  if (total > 100) {
    spentPct = (spentPct / total) * 100;
    savedPct = (savedPct / total) * 100;
  }
  return { spentPct, savedPct, restPct: Math.max(0, 100 - spentPct - savedPct) };
}

// ---------- الاتجاه لعدة أشهر ----------

export function monthlyTrend(txs: readonly Entry[], endKey: string, currency: string, months = 6): TrendPoint[] {
  const out: TrendPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const key = shiftMonth(endKey, -i);
    const s = monthStats(txs, key, currency);
    out.push({ key, income: s.income, expense: s.expense, saved: s.saved });
  }
  return out;
}

// ---------- المقارنة بين شهرين ----------

/** الفرق بين قيمة حالية وسابقة، ونسبته (null إذا كانت السابقة صفراً) */
export function compareValues(current: number, previous: number): Compare {
  const diff = current - previous;
  return { current, previous, diff, pct: previous ? (diff / Math.abs(previous)) * 100 : null };
}

/** مقارنة مصاريف التصنيفات بين شهرين: أكبر التصنيفات حجماً أولاً */
export function compareCategories(
  txs: readonly Entry[],
  key: string,
  prevKey: string,
  currency: string,
  limit = 6,
): Array<Compare & { name: string }> {
  const now = monthStats(txs, key, currency);
  const before = monthStats(txs, prevKey, currency);
  const prevByName = new Map(before.categories.map((c) => [c.name, c.amount]));
  const nowByName = new Map(now.categories.map((c) => [c.name, c.amount]));
  const names = new Set<string>([...nowByName.keys(), ...prevByName.keys()]);

  return [...names]
    .map((name) => ({ name, ...compareValues(nowByName.get(name) || 0, prevByName.get(name) || 0) }))
    .sort((a, b) => (b.current - a.current) || (b.previous - a.previous))
    .slice(0, limit);
}

// ---------- العملة الأساسية والتحويل ----------
// الليرة السورية هي العملة الأساسية لكل الإجماليات، والدولار يُحوَّل إليها بسعر الصرف المحفوظ.

export const BASE_CURRENCY = 'ليرة سورية';
export const USD = 'دولار';
/** سعر الشراء من موقع «الليرة اليوم» (sp-today.com) بتاريخ 15/12/2026، وهو تقديري فقط */
export const FX_DEFAULT = { rate: 159, date: '2026-12-15' } as const;

/** قيمة مبلغ بالليرة السورية، أو null إن كانت العملة غير قابلة للتحويل */
export function toBase(amount: number, currency: string, rate?: number | null): number | null {
  const value = Number(amount) || 0;
  if (currency === BASE_CURRENCY) return value;
  if (currency === USD && Number(rate) > 0) return value * Number(rate);
  return null;
}

/**
 * نسخة من العمليات بالليرة السورية. كل عملية بسعرها المحفوظ عند تسجيلها،
 * والعمليات القديمة بالسعر الحالي. العمليات بعملات غير قابلة للتحويل تُستبعد ويُعاد عددها.
 */
export function toBaseTransactions<T extends Entry>(txs: readonly T[], currentRate: number): { txs: T[]; skipped: number } {
  const out: T[] = [];
  let skipped = 0;
  for (const t of txs) {
    const value = toBase(t.amount, t.currency, t.rate || currentRate);
    if (value === null) {
      skipped += 1;
      continue;
    }
    out.push({ ...t, amount: value, currency: BASE_CURRENCY });
  }
  return { txs: out, skipped };
}

/**
 * المتبقي من دين بالليرة السورية، تقديراً بسعر الإعدادات الحالي. الدين يبقى بعملته الأصلية
 * ولا يُحفظ معه سعر صرف، فيتغير معادله بالليرة مع السعر التقديري فقط.
 */
export function remainingBase(debt: { remaining: number; currency: string }, currentRate: number): number {
  return toBase(debt.remaining, debt.currency, currentRate) ?? 0;
}

/** قيمة المقتنيات بالليرة السورية. ما لا يمكن تقييمه (مثل الذهب) يُعاد اسمه فقط */
export function holdingsValue(holdings: Record<string, number>, currentRate: number): { total: number; unvalued: string[] } {
  let total = 0;
  const unvalued: string[] = [];
  for (const [cur, amount] of Object.entries(holdings)) {
    const value = toBase(amount, cur, currentRate);
    if (value === null) unvalued.push(cur);
    else total += value;
  }
  return { total, unvalued };
}

// ---------- الراتب وتقسيمه حسب الاحتياجات ----------

export const SAVINGS_KEY = 'ادخار';

/** المجموعات والبنود بنسبها الافتراضية: 50% احتياجات، 30% رغبات، 20% ادخار */
export const PLAN_GROUPS: readonly PlanGroupDef[] = [
  {
    key: 'needs',
    label: 'احتياجات أساسية',
    items: [
      { key: 'إيجار وسكن', pct: 24 },
      { key: 'طعام ومطاعم', pct: 12 },
      { key: 'مواصلات', pct: 5 },
      { key: 'فواتير وخدمات', pct: 5 },
      { key: 'صحة', pct: 3 },
      { key: 'تعليم', pct: 1 },
    ],
  },
  {
    key: 'wants',
    label: 'رغبات',
    items: [
      { key: 'تسوق', pct: 5 },
      { key: 'ملابس', pct: 3 },
      { key: 'ترفيه وسفر', pct: 7 },
      { key: 'هدايا', pct: 3 },
      { key: 'أخرى', pct: 12 },
    ],
  },
  {
    key: 'savings',
    label: 'ادخار',
    items: [{ key: SAVINGS_KEY, pct: 20 }],
  },
];

export const DEFAULT_PCT: Record<string, number> = Object.fromEntries(
  PLAN_GROUPS.flatMap((g) => g.items.map((i): [string, number] => [i.key, i.pct])),
);

/** نسبة بند: من إعدادات المستخدم إن وُجدت، وإلا الافتراضية */
function pctOfItem(key: string, pctMap?: Record<string, number> | null): number {
  if (pctMap && Object.prototype.hasOwnProperty.call(pctMap, key)) return Number(pctMap[key]) || 0;
  return DEFAULT_PCT[key] ?? 0;
}

/** توزيع الراتب على البنود: مبلغ البند = الراتب × نسبته */
export function budgetPlan({ salary, pctMap = null }: { salary: number; pctMap?: Record<string, number> | null }): BudgetPlan {
  const base = Number(salary) || 0;
  const groups: BudgetGroup[] = PLAN_GROUPS.map((g) => {
    const items: BudgetItem[] = g.items.map((it) => {
      const pct = pctOfItem(it.key, pctMap);
      return { key: it.key, group: g.key, pct, amount: (base * pct) / 100 };
    });
    return {
      key: g.key,
      label: g.label,
      items,
      pct: sumBy(items, (i) => i.pct),
      amount: sumBy(items, (i) => i.amount),
    };
  });
  const totalPct = sumBy(groups, (g) => g.pct);
  const savingsGroup = groups.find((g) => g.key === 'savings');
  const spendGroups = groups.filter((g) => g.key !== 'savings');
  return {
    salary: base,
    groups,
    items: groups.flatMap((g) => g.items),
    totalPct,
    unallocatedPct: 100 - totalPct,
    spendPct: sumBy(spendGroups, (g) => g.pct),
    spendAmount: sumBy(spendGroups, (g) => g.amount),
    savingsAmount: savingsGroup?.amount ?? 0,
  };
}

/**
 * الراتب المعتمد لشهر. الراتب لا يُجدَّد كل شهر، فالأولوية:
 * 1) المسجّل لهذا الشهر، 2) آخر راتب مسجّل قبله (يُرحَّل)، 3) تقدير الإعدادات للشهر الحالي والقادم، 4) لا شيء.
 */
export function salaryBasis({
  txs,
  key,
  todayKey,
  usd,
  rate,
}: {
  txs: readonly Entry[];
  key: string;
  todayKey: string;
  usd: number;
  rate: number;
}): SalaryBasis {
  const recorded = txs.filter((t) => t.isSalary && monthKeyOf(t.date) === key);
  if (recorded.length) return { amount: sumBy(recorded, (t) => t.amount), source: 'recorded', fromKey: key };

  const earlier = txs.filter((t) => t.isSalary && monthKeyOf(t.date) < key);
  if (earlier.length) {
    const lastKey = earlier.reduce((best, t) => (monthKeyOf(t.date) > best ? monthKeyOf(t.date) : best), '');
    const carried = earlier.filter((t) => monthKeyOf(t.date) === lastKey);
    return { amount: sumBy(carried, (t) => t.amount), source: 'carried', fromKey: lastKey };
  }

  const expected = (Number(usd) || 0) * (Number(rate) || 0);
  if (expected > 0 && key >= todayKey) return { amount: expected, source: 'expected', fromKey: null };
  return { amount: 0, source: 'none', fromKey: null };
}

/** حالة البند حسب نسبة ما صُرف من مخصصه: ok دون 75%، ثم warn حتى 90%، ثم danger حتى 100%، ثم over */
export function itemState(spent: number, amount: number): ItemState {
  if (!(amount > 0)) return spent > 0 ? 'over' : 'none';
  const pct = (spent / amount) * 100;
  if (pct >= 100) return 'over';
  if (pct >= 90) return 'danger';
  if (pct >= 75) return 'warn';
  return 'ok';
}

/** ما صُرف فعلاً من كل بند هذا الشهر، ونسبته من مخصصه، والمصاريف خارج الخطة */
export function planUsage({ plan, stats }: { plan: BudgetPlan; stats: MonthStats }): PlanUsage {
  const spentByName = new Map(stats.categories.map((c) => [c.name, c.amount]));
  const items: UsageItem[] = plan.items.map((it) => {
    const spent = it.key === SAVINGS_KEY ? stats.saved : (spentByName.get(it.key) || 0);
    return {
      ...it,
      spent,
      remaining: it.amount - spent,
      usedPct: it.amount > 0 ? (spent / it.amount) * 100 : null,
      state: itemState(spent, it.amount),
    };
  });
  const groups: UsageGroup[] = plan.groups.map((g) => {
    const list = items.filter((i) => i.group === g.key);
    const amount = sumBy(list, (i) => i.amount);
    const spent = sumBy(list, (i) => i.spent);
    return {
      key: g.key,
      label: g.label,
      amount,
      spent,
      remaining: amount - spent,
      usedPct: amount > 0 ? (spent / amount) * 100 : null,
      state: itemState(spent, amount),
    };
  });
  const plannedSpent = sumBy(
    items.filter((i) => i.key !== SAVINGS_KEY),
    (i) => i.spent,
  );
  return { items, groups, plannedSpent, unplanned: Math.max(0, stats.expense - plannedSpent) };
}
