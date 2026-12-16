// طبقة العرض المشتقة: تحوّل العمليات والديون والإعدادات إلى كل ما تحتاجه الشاشات.
// دالة نقية بالكامل، ترجمة لـ src/lib/view.ts في نسخة الويب.
import 'finance.dart';
import 'models.dart';

const int warnPct = 75;
const int dangerPct = 90;

/// عدد الأشهر التي تُحفظ سجلاتها لمتابعة الترحيل عبر الزمن
const int historyMonths = 12;

/// الإعدادات بعد دمج القيم الافتراضية وقيم المحفوظات القديمة
class EffectiveSettings {
  const EffectiveSettings({
    required this.salaryUsd,
    required this.fxRate,
    required this.fxDate,
    required this.reserve,
    required this.pct,
  });

  final double salaryUsd;
  final double fxRate;
  final String fxDate;
  final double reserve;
  final Map<String, double>? pct;
}

EffectiveSettings effectiveSettings(PlanSettings? plan, [double legacyReserve = 0]) {
  return EffectiveSettings(
    salaryUsd: plan?.salaryUsd ?? 0,
    fxRate: plan != null && plan.fxRate > 0 ? plan.fxRate : fxDefaultRate,
    fxDate: (plan?.fxDate.isNotEmpty ?? false) ? plan!.fxDate : fxDefaultDate,
    reserve: plan != null ? plan.reserve : legacyReserve,
    pct: plan?.pct,
  );
}

/// الدين مع حساب تقدمه: المدفوع، والمتبقي، وأيام الاستحقاق
class DebtView {
  const DebtView({
    required this.debt,
    required this.paid,
    required this.remaining,
    required this.pct,
    required this.settled,
    required this.daysLeft,
    required this.amountBase,
    required this.remainingBase,
  });

  final Debt debt;
  final double paid;
  final double remaining;
  final double pct;
  final bool settled;
  final int? daysLeft;

  /// المبلغ الأصلي بالليرة السورية
  final double amountBase;

  /// المتبقي بالليرة السورية
  final double remainingBase;

  String get id => debt.id;
  DebtDirection get direction => debt.direction;
  String get person => debt.person;
  double get amount => debt.amount;
  String get currency => debt.currency;
  DateTime? get dueDate => debt.dueDate;
  String get note => debt.note;
}

/// تقدم الدين: المدفوع من عمليات السداد، والمتبقي، وأيام الاستحقاق
DebtView debtProgress(Debt debt, Iterable<Transaction> txs, DateTime today, double fxRate) {
  var paid = 0.0;
  for (final t in txs) {
    if (t.debtId == debt.id && t.debtRole == DebtRole.pay) paid += t.amount;
  }
  final remaining = (debt.amount - paid) < 0 ? 0.0 : debt.amount - paid;
  final pct = debt.amount > 0 ? (paid / debt.amount * 100).clamp(0, 100).toDouble() : 0.0;
  final daysLeft = debt.dueDate != null ? daysBetween(today, debt.dueDate!) : null;
  return DebtView(
    debt: debt,
    paid: paid,
    remaining: remaining,
    pct: pct,
    settled: remaining < 0.005,
    daysLeft: daysLeft,
    amountBase: toBase(debt.amount, debt.currency, fxRate) ?? 0,
    remainingBase: remainingBase(remaining, debt.currency, fxRate),
  );
}

/// ما تملكه بعملة واحدة الآن، بالعملة نفسها: المحفظة والمدخرات والديون المفتوحة
class WalletView {
  const WalletView({
    required this.currency,
    required this.cash,
    required this.savings,
    required this.owedToMe,
    required this.iOwe,
  });

  final String currency;

  /// رصيد المحفظة الآن، من كل الحركات حتى اليوم
  final double cash;

  /// المدخرات والمقتنيات بالعملة نفسها
  final double savings;

  /// ما لك عند الآخرين بهذه العملة ولم يُسدَّد بعد
  final double owedToMe;

  /// ما عليك للآخرين بهذه العملة ولم يُسدَّد بعد
  final double iOwe;
}

/// مجموع الديون المفتوحة لكل عملة بعملتها الأصلية، والصافي = لك - عليك
class CurrencyDebtTotals {
  const CurrencyDebtTotals({required this.currency, required this.owedToMe, required this.iOwe, required this.net});
  final String currency;
  final double owedToMe;
  final double iOwe;
  final double net;
}

class CurrencyHistory {
  const CurrencyHistory({required this.currency, required this.months});
  final String currency;
  final List<CashLedger> months;
}

class FinanceView {
  const FinanceView({
    required this.month,
    required this.prevKey,
    required this.today,
    required this.settings,
    required this.baseTxs,
    required this.skipped,
    required this.stats,
    required this.prevStats,
    required this.breakdown,
    required this.prevBreakdown,
    required this.ledgers,
    required this.history,
    required this.historyKeys,
    required this.wallet,
    required this.salary,
    required this.recordedSalary,
    required this.budgetPlan,
    required this.budget,
    required this.monthPlan,
    required this.usage,
    required this.allocation,
    required this.alerts,
    required this.debts,
    required this.holdings,
    required this.holdingsTotal,
    required this.unvaluedHoldings,
    required this.wallets,
  });

  final String month;
  final String prevKey;
  final DateTime today;
  final EffectiveSettings settings;

  /// العمليات بالليرة السورية (ما عدا غير القابلة للتحويل)
  final List<Transaction> baseTxs;
  final int skipped;
  final MonthStats stats;
  final MonthStats prevStats;

  /// الشهر لكل عملة على حدة بقيمها الأصلية
  final List<CurrencyBreakdown> breakdown;
  final List<CurrencyBreakdown> prevBreakdown;

  /// كشف الشهر لكل عملة نشطة، والليرة أولاً
  final List<CashLedger> ledgers;

  /// آخر اثني عشر شهراً لكل عملة نشطة
  final List<CurrencyHistory> history;
  final List<String> historyKeys;

  /// رصيد الليرة السورية بنهاية الشهر، ويُستخدم للاحتياطي
  final double wallet;
  final SalaryBasis salary;
  final Transaction? recordedSalary;
  final BudgetPlan budgetPlan;

  /// ميزانية الصرف للشهر، وتساوي صفراً قبل تحديد الراتب
  final double budget;
  final MonthPlan monthPlan;
  final PlanUsage usage;
  final Allocation? allocation;
  final List<Alert> alerts;
  final List<DebtView> debts;
  final Map<String, double> holdings;
  final double holdingsTotal;
  final List<String> unvaluedHoldings;

  /// ما يملكه المستخدم بكل عملة نشطة، والليرة أولاً
  final List<WalletView> wallets;
}

FinanceView selectFinanceView({
  required List<Transaction> transactions,
  required List<Debt> debts,
  required PlanSettings? plan,
  double legacyReserve = 0,
  required String month,
  required DateTime today,
}) {
  final settings = effectiveSettings(plan, legacyReserve);
  final converted = toBaseTransactions(transactions, settings.fxRate);
  final baseTxs = converted.txs;
  final skipped = converted.skipped;

  final stats = monthStats(baseTxs, month, baseCurrency);
  final prevKey = shiftMonth(month, -1);
  final prevStats = monthStats(baseTxs, prevKey, baseCurrency);
  // التفصيل من العمليات الأصلية لا المحوّلة، حتى يبقى الدولار دولاراً والليرة ليرة
  final breakdown = currencyBreakdown(transactions, month);
  final prevBreakdown = currencyBreakdown(transactions, prevKey);

  final historyKeys = List.generate(historyMonths, (i) => shiftMonth(month, i - (historyMonths - 1)));
  final history = currenciesIn(transactions)
      .map((currency) => CurrencyHistory(
            currency: currency,
            months: historyKeys.map((key) => cashLedger(transactions, key, currency)).toList(),
          ))
      .where((item) => item.currency == baseCurrency || item.months.any((m) => m.isActive))
      .toList();
  final ledgers = history.map((item) => item.months.last).toList();

  final salary = salaryBasis(
    txs: transactions,
    key: month,
    todayKey: monthKeyOf(today),
    usd: settings.salaryUsd,
    rate: settings.fxRate,
  );
  Transaction? recordedSalary;
  for (final t in transactions) {
    if (t.isSalary && monthKeyOf(t.date) == month) {
      recordedSalary = t;
      break;
    }
  }
  final bPlan = budgetPlan(salary: salary.amount, pctMap: settings.pct);
  final budget = salary.amount > 0 ? bPlan.spendAmount : 0.0;
  final mPlan = monthPlan(key: month, today: today, spent: stats.expense, budget: budget);
  final usage = planUsage(plan: bPlan, stats: stats);
  final primaryLedgers = ledgers.where((l) => l.currency == baseCurrency).toList();
  final wallet = primaryLedgers.isEmpty ? 0.0 : primaryLedgers.first.closing;

  final debtViews = debts.map((d) => debtProgress(d, transactions, today, settings.fxRate)).toList();

  final alerts = computeAlerts(
    stats: stats,
    plan: mPlan,
    wallet: wallet,
    reserve: settings.reserve,
    budget: budget,
    warnPct: warnPct.toDouble(),
    dangerPct: dangerPct.toDouble(),
    debts: debtViews
        .map((d) => DebtAlertInput(
              direction: d.direction,
              person: d.person,
              settled: d.settled,
              daysLeft: d.daysLeft,
              remaining: d.remainingBase,
            ))
        .toList(),
    usage: usage,
  );
  if (skipped > 0) {
    alerts.add(Alert(
      level: AlertLevel.info,
      title: 'عمليات غير محسوبة',
      text: '$skipped عملية بعملة غير الليرة والدولار لم تدخل في الإجماليات.',
    ));
  }

  // المقتنيات من العمليات الأصلية لأن كل عملة تُحسب بقيمتها الأصلية
  final holdings = holdingsOf(transactions);
  final held = holdingsValue(holdings, settings.fxRate);
  final wallets = walletViews(transactions, debtViews, holdings);

  return FinanceView(
    month: month,
    prevKey: prevKey,
    today: today,
    settings: settings,
    baseTxs: baseTxs,
    skipped: skipped,
    stats: stats,
    prevStats: prevStats,
    breakdown: breakdown,
    prevBreakdown: prevBreakdown,
    ledgers: ledgers,
    history: history,
    historyKeys: historyKeys,
    wallet: wallet,
    salary: salary,
    recordedSalary: recordedSalary,
    budgetPlan: bPlan,
    budget: budget,
    monthPlan: mPlan,
    usage: usage,
    allocation: allocation(stats),
    alerts: alerts,
    debts: debtViews,
    holdings: holdings,
    holdingsTotal: held.total,
    unvaluedHoldings: held.unvalued,
    wallets: wallets,
  );
}

/// ما يملكه المستخدم بكل عملة، بقيمها الأصلية. عملة تظهر إن كان لها حركة نقدية أو دين، والليرة تظهر دائماً
List<WalletView> walletViews(List<Transaction> transactions, List<DebtView> debts, Map<String, double> holdings) {
  final currencies = currenciesIn(transactions).where((currency) =>
      currency == baseCurrency ||
      transactions.any((t) => t.currency == currency) ||
      debts.any((d) => d.currency == currency));
  return currencies.map((currency) {
    final open = debts.where((d) => d.currency == currency && !d.settled).toList();
    return WalletView(
      currency: currency,
      cash: walletBalance(transactions, currency),
      savings: holdings[currency] ?? 0,
      owedToMe: open.where((d) => d.direction == DebtDirection.lent).fold(0.0, (s, d) => s + d.remaining),
      iOwe: open.where((d) => d.direction == DebtDirection.borrowed).fold(0.0, (s, d) => s + d.remaining),
    );
  }).toList();
}

/// مجاميع الديون المفتوحة لكل عملة بعملتها الأصلية، مرتبةً بالليرة أولاً ثم الدولار
List<CurrencyDebtTotals> debtTotalsByCurrency(List<DebtView> debts) {
  final map = <String, List<double>>{};
  for (final d in debts) {
    if (d.settled) continue;
    final entry = map.putIfAbsent(d.currency, () => [0.0, 0.0]);
    if (d.direction == DebtDirection.lent) {
      entry[0] += d.remaining;
    } else {
      entry[1] += d.remaining;
    }
  }
  final currencies = map.keys.toList()..sort(compareCurrencies);
  return currencies.map((currency) {
    final entry = map[currency]!;
    return CurrencyDebtTotals(
      currency: currency,
      owedToMe: entry[0],
      iOwe: entry[1],
      net: entry[0] - entry[1],
    );
  }).toList();
}

/// مجموع المتبقي من الديون بالليرة السورية، مفصولاً حسب الاتجاه
({double owedToMe, double iOwe, double net}) debtTotals(List<DebtView> debts) {
  final open = debts.where((d) => !d.settled).toList();
  final owedToMe = open.where((d) => d.direction == DebtDirection.lent).fold(0.0, (s, d) => s + d.remainingBase);
  final iOwe = open.where((d) => d.direction == DebtDirection.borrowed).fold(0.0, (s, d) => s + d.remainingBase);
  return (owedToMe: owedToMe, iOwe: iOwe, net: owedToMe - iOwe);
}
