// حسابات مالية خالصة: بلا واجهة ولا Firebase. ترجمة مباشرة لـ src/lib/finance.ts في نسخة الويب،
// والقواعد نفسها، حتى تطابق أرقام الموبايل أرقام الداشبورد تماماً.
import 'package:intl/intl.dart';

import 'models.dart';

const String baseCurrency = 'ليرة سورية';
const String usd = 'دولار';

/// سعر الشراء من موقع «الليرة اليوم» بتاريخ 15/12/2026، وهو تقديري فقط
const double fxDefaultRate = 159;
const String fxDefaultDate = '2026-12-15';

const String savingsKey = 'ادخار';

final NumberFormat _moneyFmt = NumberFormat('#,##0.##', 'en_US');

String formatMoney(num n) => _moneyFmt.format(n.isFinite ? n : 0);

double _sumBy<T>(Iterable<T> list, double? Function(T) pick) {
  var total = 0.0;
  for (final item in list) {
    total += pick(item) ?? 0;
  }
  return total;
}

double clampDouble(double n, double min, double max) => n < min ? min : (n > max ? max : n);

// ---------- التواريخ ----------

String monthKeyOf(DateTime date) => '${date.year}-${date.month.toString().padLeft(2, '0')}';

/// ينقل مفتاح الشهر (YYYY-MM) بعدد من الأشهر
String shiftMonth(String key, int delta) {
  final parts = key.split('-');
  final year = int.parse(parts[0]);
  final month = int.parse(parts[1]);
  return monthKeyOf(DateTime(year, month - 1 + delta, 1));
}

/// عدد الأيام بين تاريخين، موجب إذا كان `to` بعد `from`
int daysBetween(DateTime from, DateTime to) {
  final a = DateTime.utc(from.year, from.month, from.day);
  final b = DateTime.utc(to.year, to.month, to.day);
  return (b.difference(a).inMilliseconds / Duration.millisecondsPerDay).round();
}

// ---------- المحفظة والحركات ----------

/// هل العملة تُحفظ في محفظة نقدية؟ الليرة والدولار. غيرهما (مثل الذهب) أصل يُقتنى
bool isWalletCurrency(String currency) => currency == baseCurrency || currency == usd;

/// أثر العملة في المحفظة (النقد) بعملتها: موجب يزيد الرصيد، وسالب ينقصه، وصفر إن لم تمسّ المحفظة
double cashDelta(Transaction t, String currency) {
  if (t.isDebt && t.debtRole == DebtRole.open) return 0.0;
  final amount = t.amount;
  final received = t.toAmount ?? 0.0;
  if (t.type == TxType.exchange) {
    return (t.currency == currency ? -amount : 0.0) + (t.toCurrency == currency ? received : 0.0);
  }
  if (t.type == TxType.adjustment) {
    // تسوية المدخرات تمسّ المدخرات فقط، لا المحفظة
    if (t.currency != currency || t.pocket == Pocket.savings) return 0.0;
    return t.direction == SavingsDirection.withdraw ? -amount : amount;
  }
  if (t.type == TxType.savings) {
    if (t.direction == SavingsDirection.withdraw) return t.toCurrency == currency ? received : 0.0;
    return t.currency == currency ? -amount : 0.0;
  }
  if (t.currency != currency || t.pocket == Pocket.savings) return 0.0;
  return t.type == TxType.income ? amount : -amount;
}

/// رصيد المحفظة (النقد المتاح) لعملة، من كل الحركات
double walletBalance(Iterable<Transaction> txs, String currency) {
  var sum = 0.0;
  for (final t in txs) {
    sum += cashDelta(t, currency);
  }
  return sum;
}

/// أثر الحركة في المقتنيات، مفتاحه العملة أو الأصل بكميته
Map<String, double> holdingDeltas(Transaction t) {
  final out = <String, double>{};
  if (t.isDebt && t.debtRole == DebtRole.open) return out;
  void add(String key, double delta) => out[key] = (out[key] ?? 0.0) + delta;

  final amount = t.amount;
  final received = t.toAmount ?? 0.0;
  if (t.type == TxType.savings) {
    if (t.direction == SavingsDirection.withdraw) {
      add(t.currency, -amount);
    } else if (t.toCurrency != null && t.toCurrency != t.currency) {
      if (received > 0) add(t.toCurrency!, received);
    } else {
      add(t.currency, amount);
    }
  } else if (t.type == TxType.expense && t.pocket == Pocket.savings) {
    add(t.currency, -amount);
  } else if (t.type == TxType.adjustment && t.pocket == Pocket.savings) {
    add(t.currency, t.direction == SavingsDirection.withdraw ? -amount : amount);
  }
  return out;
}

enum MovementKind {
  income,
  expense,
  debtIn,
  debtOut,
  savingsIn,
  savingsOut,
  exchangeIn,
  exchangeOut,
  adjustment,
  expenseFromSavings,
}

/// نوع الحركة بالنسبة لعملة، أو null إن لم تمسّ هذه العملة محفظتها ولا مدخراتها
MovementKind? movementKindOf(Transaction t, String currency) {
  if (t.isDebt && t.debtRole == DebtRole.open) return null;
  if (t.type == TxType.exchange) {
    if (t.currency == currency) return MovementKind.exchangeOut;
    return t.toCurrency == currency ? MovementKind.exchangeIn : null;
  }
  if (t.type == TxType.adjustment) return t.currency == currency ? MovementKind.adjustment : null;
  if (t.type == TxType.savings) {
    return t.direction == SavingsDirection.withdraw ? MovementKind.savingsOut : MovementKind.savingsIn;
  }
  if (t.type == TxType.expense && t.pocket == Pocket.savings) return MovementKind.expenseFromSavings;
  if (t.type == TxType.income) return t.isDebt ? MovementKind.debtIn : MovementKind.income;
  return t.isDebt ? MovementKind.debtOut : MovementKind.expense;
}

/// سعر الصرف الضمني (ل.س لكل دولار) من تصريف بين الليرة والدولار، وإلا null
double? exchangeRate(double amount, String currency, double toAmount, String toCurrency) {
  if (!(amount > 0) || !(toAmount > 0)) return null;
  if (currency == usd && toCurrency == baseCurrency) return toAmount / amount;
  if (currency == baseCurrency && toCurrency == usd) return amount / toAmount;
  return null;
}

class AdjustmentDiff {
  const AdjustmentDiff(this.amount, this.direction);
  final double amount;
  final SavingsDirection direction;
}

/// الفرق بين الرصيد المسجَّل والفعلي: زيادة أو نقص، وإن تساويا فلا تسوية
AdjustmentDiff? adjustmentFor(double recorded, double actual) {
  final diff = (actual - recorded) * 100;
  final rounded = diff.roundToDouble() / 100;
  if (!rounded.isFinite || rounded == 0) return null;
  return AdjustmentDiff(
    rounded.abs(),
    rounded > 0 ? SavingsDirection.deposit : SavingsDirection.withdraw,
  );
}

/// حركة في كشف عملة: أثرها في المحفظة والمدخرات، والرصيد بعدها
class WalletMovement {
  WalletMovement({
    required this.entry,
    required this.kind,
    required this.cash,
    required this.savings,
    required this.cashAfter,
    required this.savingsAfter,
  });

  final Transaction entry;
  final MovementKind kind;
  final double cash;
  final double savings;
  final double cashAfter;
  final double savingsAfter;
}

/// كشف عملة كاملاً من أقدم حركة إلى أحدثها، مع رصيد المحفظة والمدخرات بعد كل حركة
List<WalletMovement> walletStatement(Iterable<Transaction> txs, String currency) {
  final indexed = <({Transaction entry, int index})>[];
  var index = 0;
  for (final t in txs) {
    indexed.add((entry: t, index: index++));
  }
  indexed.sort((a, b) {
    final byDate = a.entry.date.compareTo(b.entry.date);
    return byDate != 0 ? byDate : a.index.compareTo(b.index);
  });

  var cashAfter = 0.0;
  var savingsAfter = 0.0;
  final out = <WalletMovement>[];
  for (final item in indexed) {
    final entry = item.entry;
    final kind = movementKindOf(entry, currency);
    if (kind == null) continue;
    final cash = cashDelta(entry, currency);
    final savings = holdingDeltas(entry)[currency] ?? 0.0;
    if (cash == 0 && savings == 0) continue;
    cashAfter += cash;
    savingsAfter += savings;
    out.add(WalletMovement(
      entry: entry,
      kind: kind,
      cash: cash,
      savings: savings,
      cashAfter: cashAfter,
      savingsAfter: savingsAfter,
    ));
  }
  return out;
}

/// المقتنيات بعملاتها الأصلية (لا بالليرة): ما أُودع فيها ناقص ما سُحب منها أو صُرف منها
Map<String, double> holdingsOf(Iterable<Transaction> txs) {
  final holdings = <String, double>{};
  for (final t in txs) {
    holdDeltasInto(holdings, t);
  }
  return holdings;
}

void holdDeltasInto(Map<String, double> holdings, Transaction t) {
  holdingDeltas(t).forEach((key, delta) {
    holdings[key] = (holdings[key] ?? 0.0) + delta;
  });
}

/// ترتيب العملات: الليرة السورية أولاً ثم الدولار ثم غيرهما
int currencyRank(String currency) => currency == baseCurrency ? 0 : (currency == usd ? 1 : 2);

int compareCurrencies(String a, String b) {
  final byRank = currencyRank(a).compareTo(currencyRank(b));
  return byRank != 0 ? byRank : a.compareTo(b);
}

/// كل العملات الواردة في العمليات، مرتبةً، والليرة السورية موجودة دائماً
List<String> currenciesIn(Iterable<Transaction> txs) {
  final set = <String>{baseCurrency};
  for (final t in txs) {
    set.add(t.currency);
    if (t.toCurrency != null) set.add(t.toCurrency!);
  }
  return set.toList()..sort(compareCurrencies);
}

// ---------- الكشف النقدي ----------

/// الكشف النقدي لعملة في شهر: يبدأ بالمرحّل من الشهر السابق، ثم حركة الشهر، وينتهي بالمتبقي
class CashLedger {
  CashLedger({required this.key, required this.currency, required this.opening});

  final String key;
  final String currency;

  /// المرحّل: رصيد المحفظة قبل بداية الشهر
  final double opening;
  double income = 0;
  double expense = 0;

  /// سداد ديون لك وصل نقداً
  double debtIn = 0;

  /// سداد ديون عليك خرج نقداً
  double debtOut = 0;

  /// ما نُقل من المحفظة إلى المدخرات
  double savingsIn = 0;

  /// ما نُقل من المدخرات إلى المحفظة بالعملة نفسها
  double savingsOut = 0;

  /// صرف من عملة أخرى وصل إلى المحفظة بهذه العملة
  double exchangeIn = 0;

  /// صرف إلى عملة أخرى خرج من المحفظة بهذه العملة
  double exchangeOut = 0;

  /// تسوية الرصيد بالصافي: موجب زيادة، وسالب نقص
  double adjustment = 0;

  /// المتبقي بنهاية الشهر، وهو المرحّل إلى الشهر التالي
  double get closing =>
      opening + income - expense + debtIn - debtOut - savingsIn + savingsOut + exchangeIn - exchangeOut + adjustment;

  bool get isActive =>
      [opening, income, expense, debtIn, debtOut, savingsIn, savingsOut, exchangeIn, exchangeOut, adjustment]
          .any((value) => value != 0);
}

CashLedger cashLedger(Iterable<Transaction> txs, String key, String currency) {
  final opening = walletBalance(txs.where((t) => monthKeyOf(t.date).compareTo(key) < 0), currency);
  final ledger = CashLedger(key: key, currency: currency, opening: opening);

  for (final t in txs) {
    if (monthKeyOf(t.date) != key) continue;
    final kind = movementKindOf(t, currency);
    if (kind == null) continue;
    // كل حركة تُصنَّف بنوعها، ومقدارها أثرها في المحفظة نفسها، فيبقى الكشف مطابقاً لرصيد المحفظة
    final cash = cashDelta(t, currency);
    switch (kind) {
      case MovementKind.income:
        ledger.income += cash;
      case MovementKind.expense:
        ledger.expense -= cash;
      case MovementKind.debtIn:
        ledger.debtIn += cash;
      case MovementKind.debtOut:
        ledger.debtOut -= cash;
      case MovementKind.savingsIn:
        ledger.savingsIn -= cash;
      case MovementKind.savingsOut:
        ledger.savingsOut += cash;
      case MovementKind.exchangeIn:
        ledger.exchangeIn += cash;
      case MovementKind.exchangeOut:
        ledger.exchangeOut -= cash;
      case MovementKind.adjustment:
        ledger.adjustment += cash;
      case MovementKind.expenseFromSavings:
        // الدفع من المدخرات لا يمسّ المحفظة
        break;
    }
  }
  return ledger;
}

// ---------- الإحصاءات ----------

class CategoryTotal {
  const CategoryTotal({required this.name, required this.amount, required this.pct});
  final String name;
  final double amount;
  final double pct;
}

class MonthStats {
  const MonthStats({
    required this.income,
    required this.expense,
    required this.saved,
    required this.remaining,
    required this.categories,
    required this.count,
  });

  final double income;
  final double expense;
  final double saved;
  final double remaining;
  final List<CategoryTotal> categories;
  final int count;

  static const empty = MonthStats(income: 0, expense: 0, saved: 0, remaining: 0, categories: [], count: 0);
}

List<CategoryTotal> _categoriesOf(Iterable<Transaction> expenses, double total) {
  final byCategory = <String, double>{};
  for (final t in expenses) {
    final name = t.category.isEmpty ? 'أخرى' : t.category;
    byCategory[name] = (byCategory[name] ?? 0) + t.amount;
  }
  final list = byCategory.entries
      .map((e) => CategoryTotal(name: e.key, amount: e.value, pct: total > 0 ? e.value / total * 100 : 0))
      .toList()
    ..sort((a, b) => b.amount.compareTo(a.amount));
  return list;
}

/// إحصاءات شهر محدد لعملة محددة. الديون مستبعدة لأنها ليست دخلاً ولا مصروفاً
MonthStats monthStats(Iterable<Transaction> txs, String key, String currency) {
  final list = txs.where((t) => t.currency == currency && monthKeyOf(t.date) == key).toList();
  final incomeList = list.where((t) => t.type == TxType.income && !t.isDebt).toList();
  final expenseList = list.where((t) => t.type == TxType.expense && !t.isDebt).toList();
  final savingsList = list.where((t) => t.type == TxType.savings && !t.isDebt).toList();

  final income = _sumBy(incomeList, (t) => t.amount);
  final expense = _sumBy(expenseList, (t) => t.amount);
  // المدخرات الصافية للشهر: الإيداع يزيدها، والسحب منها ينقصها
  final saved = _sumBy(
    savingsList,
    (t) => t.direction == SavingsDirection.withdraw ? -(t.toAmount ?? 0) : t.amount,
  );

  return MonthStats(
    income: income,
    expense: expense,
    saved: saved,
    remaining: income - expense - saved,
    categories: _categoriesOf(expenseList, expense),
    count: list.length,
  );
}

/// تفصيل الشهر لعملة واحدة بقيمها الأصلية. لا يُحوَّل شيء ولا يُدمج مع عملة أخرى
class CurrencyBreakdown {
  const CurrencyBreakdown({
    required this.currency,
    required this.income,
    required this.expense,
    required this.saved,
    required this.remaining,
    required this.count,
    required this.categories,
  });

  final String currency;
  final double income;
  final double expense;

  /// صافي المدخرات بهذه العملة: الإيداع يزيدها، والسحب منها ينقصها
  final double saved;

  /// الدخل ناقص المصاريف والمدخرات بهذه العملة
  final double remaining;
  final int count;
  final List<CategoryTotal> categories;
}

/// تفصيل الشهر لكل عملة على حدة، بقيمها الأصلية. الديون والتصريف والتسوية مستبعدة
List<CurrencyBreakdown> currencyBreakdown(Iterable<Transaction> txs, String key) {
  final groups = <String, _Group>{};
  for (final t in txs) {
    if (t.isDebt || monthKeyOf(t.date) != key || t.type == TxType.exchange || t.type == TxType.adjustment) continue;
    final group = groups.putIfAbsent(t.currency, _Group.new);
    final amount = t.amount;
    group.count += 1;
    if (t.type == TxType.income) {
      group.income += amount;
    } else if (t.type == TxType.expense) {
      group.expense += amount;
      group.expenses.add(t);
    } else {
      // المدخرات بعملتها: المبلغ المستلم بالليرة عند السحب لا يدخل هنا
      group.saved += t.direction == SavingsDirection.withdraw ? -amount : amount;
    }
  }

  final currencies = groups.keys.toList()..sort(compareCurrencies);
  return currencies.map((currency) {
    final group = groups[currency]!;
    return CurrencyBreakdown(
      currency: currency,
      income: group.income,
      expense: group.expense,
      saved: group.saved,
      remaining: group.income - group.expense - group.saved,
      count: group.count,
      categories: _categoriesOf(group.expenses, group.expense),
    );
  }).toList();
}

class _Group {
  double income = 0;
  double expense = 0;
  double saved = 0;
  int count = 0;
  final List<Transaction> expenses = [];
}

// ---------- خطة الشهر ----------

class MonthPlan {
  const MonthPlan({
    required this.daysInMonth,
    required this.elapsed,
    required this.daysLeft,
    required this.current,
    required this.past,
    required this.projected,
    required this.remainingBudget,
    required this.dailyAllowance,
    required this.usedPct,
  });

  final int daysInMonth;
  final int elapsed;
  final int daysLeft;
  final bool current;
  final bool past;
  final double? projected;
  final double? remainingBudget;
  final double? dailyAllowance;
  final double? usedPct;
}

/// خطة الشهر: الصرف اليومي المسموح، والأيام المتبقية، والمتوقع بنهاية الشهر.
/// المسموح يومياً = ميزانية الصرف مقسومة على أيام الشهر كاملة، فيبقى ثابتاً طوال الشهر
MonthPlan monthPlan({required String key, required DateTime today, required double spent, double budget = 0}) {
  final parts = key.split('-');
  final year = int.parse(parts[0]);
  final month = int.parse(parts[1]);
  final daysInMonth = DateTime(year, month + 1, 0).day;
  final todayKey = monthKeyOf(today);
  final current = key == todayKey;
  final past = key.compareTo(todayKey) < 0;

  final elapsed = current ? today.day : (past ? daysInMonth : 0);
  final daysLeft = current ? daysInMonth - today.day + 1 : 0; // يشمل اليوم
  final projected = elapsed > 0 ? (current ? spent / elapsed * daysInMonth : spent) : null;
  final remainingBudget = budget > 0 ? budget - spent : null;
  final dailyAllowance = current && budget > 0 ? budget / daysInMonth : null;
  final usedPct = budget > 0 ? spent / budget * 100 : null;

  return MonthPlan(
    daysInMonth: daysInMonth,
    elapsed: elapsed,
    daysLeft: daysLeft,
    current: current,
    past: past,
    projected: projected,
    remainingBudget: remainingBudget,
    dailyAllowance: dailyAllowance,
    usedPct: usedPct,
  );
}

// ---------- الديون ----------

/// ماذا يحدث لحركة الدين النقدية عند الحفظ
enum CashEntryAction { create, update, delete, none }

CashEntryAction cashEntryAction({required bool hasOpenEntry, required bool moveCash}) {
  if (moveCash) return hasOpenEntry ? CashEntryAction.update : CashEntryAction.create;
  return hasOpenEntry ? CashEntryAction.delete : CashEntryAction.none;
}

// ---------- التنبيهات ----------

enum AlertLevel { danger, warn, info, ok }

const Map<AlertLevel, int> levelOrder = {
  AlertLevel.danger: 0,
  AlertLevel.warn: 1,
  AlertLevel.info: 2,
  AlertLevel.ok: 3,
};

class Alert {
  const Alert({required this.level, required this.title, required this.text});
  final AlertLevel level;
  final String title;
  final String text;
}

class DebtAlertInput {
  const DebtAlertInput({
    required this.direction,
    required this.person,
    required this.settled,
    required this.daysLeft,
    required this.remaining,
  });

  final DebtDirection direction;
  final String person;
  final bool settled;
  final int? daysLeft;
  final double remaining;
}

/// قائمة تنبيهات مرتبة من الأخطر إلى الأقل
List<Alert> computeAlerts({
  required MonthStats stats,
  required MonthPlan plan,
  required double wallet,
  double reserve = 0,
  double budget = 0,
  double warnPct = 75,
  double dangerPct = 90,
  List<DebtAlertInput> debts = const [],
  PlanUsage? usage,
}) {
  final alerts = <Alert>[];

  // 1) الإنفاق مقابل الميزانية، أو مقابل الدخل إن لم تُحدد ميزانية
  final base = budget > 0 ? budget : stats.income;
  final basis = budget > 0 ? 'الميزانية' : 'دخل الشهر';
  if (base > 0) {
    final pct = stats.expense / base * 100;
    if (pct >= 100) {
      alerts.add(Alert(
        level: AlertLevel.danger,
        title: 'تجاوزت $basis',
        text: 'صرفت ${formatMoney(stats.expense)} من أصل ${formatMoney(base)}.',
      ));
    } else if (pct >= dangerPct) {
      alerts.add(Alert(
        level: AlertLevel.danger,
        title: 'وصلت إلى المرحلة الخطرة',
        text: 'استهلكت ${pct.floor()}% من $basis، والمتبقي ${formatMoney(base - stats.expense)}.',
      ));
    } else if (pct >= warnPct) {
      alerts.add(Alert(
        level: AlertLevel.warn,
        title: 'اقتربت من الحد',
        text: 'استهلكت ${pct.floor()}% من $basis. خفف المصاريف غير الضرورية.',
      ));
    }

    // توقع بنهاية الشهر بالوتيرة الحالية
    if (plan.current && budget > 0 && plan.projected != null && plan.projected! > budget && pct < 100) {
      alerts.add(Alert(
        level: AlertLevel.warn,
        title: 'بوتيرتك الحالية ستتجاوز الميزانية',
        text: 'متوقع أن تصل المصاريف إلى ${formatMoney(plan.projected!)} بنهاية الشهر.',
      ));
    }
  }

  // 2) مخصصات بنود الراتب: تجاوز البند، ثم الاقتراب منه
  if (usage != null) {
    final spending = usage.items.where((i) => i.key != savingsKey).toList();
    for (final i in spending.where((x) => x.state == ItemState.over).take(3)) {
      alerts.add(Alert(
        level: AlertLevel.danger,
        title: 'تجاوزت مخصص ${i.key}',
        text: 'صرفت ${formatMoney(i.spent)} من أصل ${formatMoney(i.amount)} مخصصة له هذا الشهر.',
      ));
    }
    for (final i in spending.where((x) => x.state == ItemState.danger).take(2)) {
      alerts.add(Alert(
        level: AlertLevel.warn,
        title: 'اقتربت من مخصص ${i.key}',
        text: 'استهلكت ${(i.usedPct ?? 0).floor()}% منه.',
      ));
    }
  }

  // 3) الاحتياطي
  if (reserve > 0) {
    if (wallet < reserve) {
      alerts.add(Alert(
        level: AlertLevel.danger,
        title: 'الرصيد دون الاحتياطي',
        text: 'رصيدك ${formatMoney(wallet)} والحد الأدنى للاحتياطي ${formatMoney(reserve)}.',
      ));
    } else if (wallet < reserve * 1.2) {
      alerts.add(Alert(
        level: AlertLevel.warn,
        title: 'الرصيد يقترب من الاحتياطي',
        text: 'رصيدك ${formatMoney(wallet)} قريب من الحد الأدنى ${formatMoney(reserve)}.',
      ));
    }
  }

  // 4) الديون المستحقة
  for (final d in debts) {
    if (d.settled || d.daysLeft == null) continue;
    final daysLeft = d.daysLeft!;
    if (d.direction == DebtDirection.borrowed) {
      if (daysLeft < 0) {
        alerts.add(Alert(
          level: AlertLevel.danger,
          title: 'دين متأخر: ${d.person}',
          text: 'تجاوز موعد السداد بـ ${-daysLeft} يوم. المتبقي ${formatMoney(d.remaining)}.',
        ));
      } else if (daysLeft <= 7) {
        final when = daysLeft == 0 ? 'اليوم' : 'خلال $daysLeft يوم';
        alerts.add(Alert(
          level: AlertLevel.warn,
          title: 'دين يستحق قريباً: ${d.person}',
          text: 'يستحق $when. المتبقي ${formatMoney(d.remaining)}.',
        ));
      }
    } else if (daysLeft < 0) {
      alerts.add(Alert(
        level: AlertLevel.info,
        title: 'مستحق لك متأخر: ${d.person}',
        text: 'المتبقي ${formatMoney(d.remaining)}.',
      ));
    }
  }

  // 5) ملاحظات عامة
  if (stats.income == 0 && stats.expense > 0 && budget == 0) {
    alerts.add(const Alert(
      level: AlertLevel.info,
      title: 'لا يوجد دخل مسجّل',
      text: 'أضف دخل الشهر لتظهر نسب الإنفاق بدقة.',
    ));
  }

  if (!alerts.any((a) => a.level == AlertLevel.danger || a.level == AlertLevel.warn)) {
    alerts.add(const Alert(level: AlertLevel.ok, title: 'وضعك المالي مستقر', text: 'مصاريفك ضمن الحدود المحددة.'));
  }

  // ترتيب مستقر كما في النسخة الأصلية: التنبيهات المتساوية في الأهمية تبقى بترتيب إضافتها
  final indexed = [for (var i = 0; i < alerts.length; i++) (alert: alerts[i], index: i)];
  indexed.sort((a, b) {
    final byLevel = levelOrder[a.alert.level]!.compareTo(levelOrder[b.alert.level]!);
    return byLevel != 0 ? byLevel : a.index.compareTo(b.index);
  });
  return indexed.map((e) => e.alert).toList();
}

// ---------- توصيات وتوزيع ----------

List<String> adviceFor(MonthStats stats) {
  final tips = <String>[];
  if (stats.income > 0) {
    final savingsRate = stats.saved / stats.income * 100;
    if (savingsRate < 10) {
      tips.add('نسبة ادخارك ${savingsRate.round()}% من الدخل. الهدف المقترح 10% على الأقل.');
    } else {
      tips.add('ممتاز، ادخرت ${savingsRate.round()}% من دخلك هذا الشهر.');
    }
    if (stats.expense > stats.income) {
      tips.add('مصاريفك تجاوزت دخلك هذا الشهر. راجع أكبر البنود أدناه.');
    }
    if (stats.remaining > 0) {
      tips.add('المتبقي من الدخل ${formatMoney(stats.remaining)}. يمكنك تحويله إلى المدخرات.');
    }
  }
  if (stats.categories.isNotEmpty) {
    final top = stats.categories.first;
    if (top.pct >= 35) {
      tips.add('${top.name} تمثل ${top.pct.round()}% من مصاريفك، وهي أكبر مجال للتوفير.');
    }
  }
  return tips;
}

class Allocation {
  const Allocation({required this.spentPct, required this.savedPct, required this.restPct});
  final double spentPct;
  final double savedPct;
  final double restPct;
}

/// توزيع الدخل: نسبة الصرف والادخار والمتبقي، ومجموعها 100%
Allocation? allocation(MonthStats stats) {
  if (stats.income <= 0) return null;
  var spentPct = clampDouble(stats.expense / stats.income * 100, 0, 100);
  var savedPct = clampDouble(stats.saved / stats.income * 100, 0, 100);
  final total = spentPct + savedPct;
  if (total > 100) {
    spentPct = spentPct / total * 100;
    savedPct = savedPct / total * 100;
  }
  return Allocation(spentPct: spentPct, savedPct: savedPct, restPct: (100 - spentPct - savedPct).clamp(0, 100).toDouble());
}

class TrendPoint {
  const TrendPoint({required this.key, required this.income, required this.expense, required this.saved});
  final String key;
  final double income;
  final double expense;
  final double saved;
}

/// آخر ستة أشهر (أو غيرها) لعملة واحدة، من الأقدم إلى الأحدث
List<TrendPoint> monthlyTrend(Iterable<Transaction> txs, String endKey, String currency, {int months = 6}) {
  final list = txs.toList();
  final out = <TrendPoint>[];
  for (var i = months - 1; i >= 0; i--) {
    final key = shiftMonth(endKey, -i);
    final s = monthStats(list, key, currency);
    out.add(TrendPoint(key: key, income: s.income, expense: s.expense, saved: s.saved));
  }
  return out;
}

class Compare {
  const Compare({required this.current, required this.previous, required this.diff, required this.pct});
  final double current;
  final double previous;
  final double diff;

  /// null إذا كانت السابقة صفراً
  final double? pct;
}

/// الفرق بين قيمة حالية وسابقة، ونسبته (null إذا كانت السابقة صفراً)
Compare compareValues(double current, double previous) {
  final diff = current - previous;
  return Compare(
    current: current,
    previous: previous,
    diff: diff,
    pct: previous != 0 ? diff / previous.abs() * 100 : null,
  );
}

// ---------- العملة الأساسية والتحويل ----------

/// قيمة مبلغ بالليرة السورية، أو null إن كانت العملة غير قابلة للتحويل
double? toBase(double amount, String currency, [double? rate]) {
  if (currency == baseCurrency) return amount;
  if (currency == usd && rate != null && rate > 0) return amount * rate;
  return null;
}

class BaseTransactions {
  const BaseTransactions(this.txs, this.skipped);
  final List<Transaction> txs;
  final int skipped;
}

/// نسخة من العمليات بالليرة السورية. كل عملية بسعرها المحفوظ، والعمليات القديمة بالسعر الحالي
BaseTransactions toBaseTransactions(Iterable<Transaction> txs, double currentRate) {
  final out = <Transaction>[];
  var skipped = 0;
  for (final t in txs) {
    final value = toBase(t.amount, t.currency, (t.rate != null && t.rate! > 0) ? t.rate : currentRate);
    if (value == null) {
      skipped += 1;
      continue;
    }
    out.add(t.copyWith(amount: value, currency: baseCurrency));
  }
  return BaseTransactions(out, skipped);
}

/// المتبقي من دين بالليرة السورية، تقديراً بسعر الإعدادات الحالي
double remainingBase(double remaining, String currency, double currentRate) {
  return toBase(remaining, currency, currentRate) ?? 0;
}

class HoldingsValue {
  const HoldingsValue(this.total, this.unvalued);
  final double total;
  final List<String> unvalued;
}

/// قيمة المقتنيات بالليرة السورية. ما لا يمكن تقييمه (مثل الذهب) يُعاد اسمه فقط
HoldingsValue holdingsValue(Map<String, double> holdings, double currentRate) {
  var total = 0.0;
  final unvalued = <String>[];
  holdings.forEach((cur, amount) {
    final value = toBase(amount, cur, currentRate);
    if (value == null) {
      unvalued.add(cur);
    } else {
      total += value;
    }
  });
  return HoldingsValue(total, unvalued);
}

// ---------- الراتب وتقسيمه حسب الاحتياجات ----------

class PlanItemDef {
  const PlanItemDef(this.key, this.pct);
  final String key;
  final double pct;
}

class PlanGroupDef {
  const PlanGroupDef(this.key, this.label, this.items);
  final String key;
  final String label;
  final List<PlanItemDef> items;
}

/// المجموعات والبنود بنسبها الافتراضية: 50% احتياجات، 30% رغبات، 20% ادخار
const List<PlanGroupDef> planGroups = [
  PlanGroupDef('needs', 'احتياجات أساسية', [
    PlanItemDef('إيجار وسكن', 24),
    PlanItemDef('طعام ومطاعم', 12),
    PlanItemDef('مواصلات', 5),
    PlanItemDef('فواتير وخدمات', 5),
    PlanItemDef('صحة', 3),
    PlanItemDef('تعليم', 1),
  ]),
  PlanGroupDef('wants', 'رغبات', [
    PlanItemDef('تسوق', 5),
    PlanItemDef('ملابس', 3),
    PlanItemDef('ترفيه وسفر', 7),
    PlanItemDef('هدايا', 3),
    PlanItemDef('أخرى', 12),
  ]),
  PlanGroupDef('savings', 'ادخار', [PlanItemDef(savingsKey, 20)]),
];

final Map<String, double> defaultPct = {
  for (final g in planGroups)
    for (final i in g.items) i.key: i.pct,
};

double _pctOfItem(String key, Map<String, double>? pctMap) {
  if (pctMap != null && pctMap.containsKey(key)) return pctMap[key] ?? 0;
  return defaultPct[key] ?? 0;
}

class BudgetItem {
  const BudgetItem({required this.key, required this.group, required this.pct, required this.amount});
  final String key;
  final String group;
  final double pct;
  final double amount;
}

class BudgetGroup {
  const BudgetGroup({required this.key, required this.label, required this.items, required this.pct, required this.amount});
  final String key;
  final String label;
  final List<BudgetItem> items;
  final double pct;
  final double amount;
}

class BudgetPlan {
  const BudgetPlan({
    required this.salary,
    required this.groups,
    required this.items,
    required this.totalPct,
    required this.unallocatedPct,
    required this.spendPct,
    required this.spendAmount,
    required this.savingsAmount,
  });

  final double salary;
  final List<BudgetGroup> groups;
  final List<BudgetItem> items;
  final double totalPct;
  final double unallocatedPct;
  final double spendPct;

  /// ميزانية الصرف للشهر: الاحتياجات والرغبات معاً
  final double spendAmount;
  final double savingsAmount;
}

/// توزيع الراتب على البنود: مبلغ البند = الراتب × نسبته
BudgetPlan budgetPlan({required double salary, Map<String, double>? pctMap}) {
  final base = salary;
  final groups = planGroups.map((g) {
    final items = g.items.map((it) {
      final pct = _pctOfItem(it.key, pctMap);
      return BudgetItem(key: it.key, group: g.key, pct: pct, amount: base * pct / 100);
    }).toList();
    return BudgetGroup(
      key: g.key,
      label: g.label,
      items: items,
      pct: items.fold(0.0, (s, i) => s + i.pct),
      amount: items.fold(0.0, (s, i) => s + i.amount),
    );
  }).toList();

  final totalPct = groups.fold(0.0, (s, g) => s + g.pct);
  final savingsGroups = groups.where((g) => g.key == 'savings').toList();
  final savingsGroup = savingsGroups.isEmpty ? null : savingsGroups.first;
  final spendGroups = groups.where((g) => g.key != 'savings').toList();
  return BudgetPlan(
    salary: base,
    groups: groups,
    items: groups.expand((g) => g.items).toList(),
    totalPct: totalPct,
    unallocatedPct: 100 - totalPct,
    spendPct: spendGroups.fold(0.0, (s, g) => s + g.pct),
    spendAmount: spendGroups.fold(0.0, (s, g) => s + g.amount),
    savingsAmount: savingsGroup?.amount ?? 0,
  );
}

enum SalarySource { recorded, carried, expected, none }

class SalaryBasis {
  const SalaryBasis({required this.amount, required this.source, required this.fromKey});
  final double amount;
  final SalarySource source;

  /// الشهر الذي أُخذ منه الراتب: الشهر نفسه إن كان مسجّلاً، أو آخر شهر سُجّل فيه راتب
  final String? fromKey;
}

/// الراتب المعتمد لشهر. الأولوية: المسجّل لهذا الشهر، ثم آخر راتب مسجّل قبله، ثم تقدير الإعدادات، ثم لا شيء
SalaryBasis salaryBasis({
  required Iterable<Transaction> txs,
  required String key,
  required String todayKey,
  required double usd,
  required double rate,
}) {
  final list = txs.toList();
  final recorded = list.where((t) => t.isSalary && monthKeyOf(t.date) == key).toList();
  if (recorded.isNotEmpty) {
    return SalaryBasis(amount: _sumBy(recorded, (t) => t.amount), source: SalarySource.recorded, fromKey: key);
  }

  final earlier = list.where((t) => t.isSalary && monthKeyOf(t.date).compareTo(key) < 0).toList();
  if (earlier.isNotEmpty) {
    var lastKey = '';
    for (final t in earlier) {
      final k = monthKeyOf(t.date);
      if (k.compareTo(lastKey) > 0) lastKey = k;
    }
    final carried = earlier.where((t) => monthKeyOf(t.date) == lastKey);
    return SalaryBasis(amount: _sumBy(carried, (t) => t.amount), source: SalarySource.carried, fromKey: lastKey);
  }

  final expected = usd * rate;
  if (expected > 0 && key.compareTo(todayKey) >= 0) {
    return SalaryBasis(amount: expected, source: SalarySource.expected, fromKey: null);
  }
  return const SalaryBasis(amount: 0, source: SalarySource.none, fromKey: null);
}

enum ItemState { none, ok, warn, danger, over }

/// حالة البند حسب نسبة ما صُرف من مخصصه: ok دون 75%، ثم warn حتى 90%، ثم danger حتى 100%، ثم over
ItemState itemState(double spent, double amount) {
  if (!(amount > 0)) return spent > 0 ? ItemState.over : ItemState.none;
  final pct = spent / amount * 100;
  if (pct >= 100) return ItemState.over;
  if (pct >= 90) return ItemState.danger;
  if (pct >= 75) return ItemState.warn;
  return ItemState.ok;
}

class UsageItem {
  const UsageItem({
    required this.key,
    required this.group,
    required this.pct,
    required this.amount,
    required this.spent,
    required this.remaining,
    required this.usedPct,
    required this.state,
  });

  final String key;
  final String group;
  final double pct;
  final double amount;
  final double spent;
  final double remaining;
  final double? usedPct;
  final ItemState state;
}

class UsageGroup {
  const UsageGroup({
    required this.key,
    required this.label,
    required this.amount,
    required this.spent,
    required this.remaining,
    required this.usedPct,
    required this.state,
  });

  final String key;
  final String label;
  final double amount;
  final double spent;
  final double remaining;
  final double? usedPct;
  final ItemState state;
}

class PlanUsage {
  const PlanUsage({required this.items, required this.groups, required this.plannedSpent, required this.unplanned});
  final List<UsageItem> items;
  final List<UsageGroup> groups;
  final double plannedSpent;
  final double unplanned;
}

/// ما صُرف فعلاً من كل بند هذا الشهر، ونسبته من مخصصه، والمصاريف خارج الخطة
PlanUsage planUsage({required BudgetPlan plan, required MonthStats stats}) {
  final spentByName = {for (final c in stats.categories) c.name: c.amount};
  final items = plan.items.map((it) {
    final double spent = it.key == savingsKey ? stats.saved : (spentByName[it.key] ?? 0.0);
    return UsageItem(
      key: it.key,
      group: it.group,
      pct: it.pct,
      amount: it.amount,
      spent: spent,
      remaining: it.amount - spent,
      usedPct: it.amount > 0 ? spent / it.amount * 100 : null,
      state: itemState(spent, it.amount),
    );
  }).toList();

  final groups = plan.groups.map((g) {
    final list = items.where((i) => i.group == g.key).toList();
    final amount = list.fold(0.0, (s, i) => s + i.amount);
    final spent = list.fold(0.0, (s, i) => s + i.spent);
    return UsageGroup(
      key: g.key,
      label: g.label,
      amount: amount,
      spent: spent,
      remaining: amount - spent,
      usedPct: amount > 0 ? spent / amount * 100 : null,
      state: itemState(spent, amount),
    );
  }).toList();

  final plannedSpent = items.where((i) => i.key != savingsKey).fold(0.0, (s, i) => s + i.spent);
  final unplanned = stats.expense - plannedSpent;
  return PlanUsage(
    items: items,
    groups: groups,
    plannedSpent: plannedSpent,
    unplanned: unplanned > 0 ? unplanned : 0,
  );
}
