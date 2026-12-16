// النماذج المشتركة بين طبقات التطبيق، مطابقة لـ src/types.ts في نسخة الويب.

/// نوع العملية. الأسماء تطابق القيم المخزّنة في Firestore تماماً.
enum TxType { income, expense, savings, exchange, adjustment }

/// مصدر المال: المحفظة (النقد المتاح) أو المدخرات (المقتنيات بعملاتها)
enum Pocket { cash, savings }

/// إيداع في المدخرات أو سحب منها. وفي التسوية: زيادة أو نقص في الرصيد
enum SavingsDirection { deposit, withdraw }

enum DebtDirection { lent, borrowed }

/// open: فتح الدين، pay: سداد على الدين
enum DebtRole { open, pay }

/// يحوّل قيمة نصية من Firestore إلى قيمة في التعداد، أو يعيد القيمة الافتراضية
T enumFromName<T extends Enum>(List<T> values, Object? raw, T fallback) {
  for (final value in values) {
    if (value.name == raw) return value;
  }
  return fallback;
}

/// عملية مالية. الحقول الخاصة بالديون والراتب اختيارية في الاستخدام اليومي
class Transaction {
  const Transaction({
    required this.id,
    required this.type,
    required this.amount,
    required this.currency,
    required this.date,
    this.rate,
    this.toAmount,
    this.toCurrency,
    this.category = 'أخرى',
    this.note = '',
    this.isDebt = false,
    this.debtId,
    this.debtRole,
    this.isSalary = false,
    this.salaryUsd,
    this.pocket = Pocket.cash,
    this.direction = SavingsDirection.deposit,
    this.item,
  });

  final String id;
  final TxType type;
  final double amount;
  final String currency;

  /// سعر الصرف (ل.س لكل دولار) المحفوظ وقت تسجيل العملية بالدولار
  final double? rate;
  final double? toAmount;
  final String? toCurrency;
  final String category;
  final String note;
  final DateTime date;
  final bool isDebt;
  final String? debtId;
  final DebtRole? debtRole;
  final bool isSalary;
  final double? salaryUsd;
  final Pocket pocket;
  final SavingsDirection direction;

  /// مخصص المصروف، مثل «السيارة»، ويُجمع مع عمليات أخرى بالاسم نفسه
  final String? item;

  Transaction copyWith({
    TxType? type,
    double? amount,
    String? currency,
    double? rate,
    double? toAmount,
    String? toCurrency,
    String? category,
    String? note,
    DateTime? date,
  }) {
    return Transaction(
      id: id,
      type: type ?? this.type,
      amount: amount ?? this.amount,
      currency: currency ?? this.currency,
      rate: rate ?? this.rate,
      toAmount: toAmount ?? this.toAmount,
      toCurrency: toCurrency ?? this.toCurrency,
      category: category ?? this.category,
      note: note ?? this.note,
      date: date ?? this.date,
      isDebt: isDebt,
      debtId: debtId,
      debtRole: debtRole,
      isSalary: isSalary,
      salaryUsd: salaryUsd,
      pocket: pocket,
      direction: direction,
      item: item,
    );
  }
}

/// دين: مستحق لك (lent) أو عليك (borrowed)
class Debt {
  const Debt({
    required this.id,
    required this.direction,
    required this.person,
    required this.amount,
    required this.currency,
    this.rate,
    this.dueDate,
    this.note = '',
  });

  final String id;
  final DebtDirection direction;
  final String person;
  final double amount;
  final String currency;

  /// قديم: لم يعد يُكتب للدين، والمعادل بالليرة يُحسب بسعر الإعدادات الحالي
  final double? rate;
  final DateTime? dueDate;
  final String note;
}

/// إعدادات الراتب وسعر الصرف التقديري والتقسيم، وتُحفظ في settings/plan
class PlanSettings {
  const PlanSettings({
    this.salaryUsd = 0,
    this.fxRate = 0,
    this.fxDate = '',
    this.reserve = 0,
    this.pct,
  });

  /// الراتب بالدولار (المعلن)
  final double salaryUsd;

  /// سعر الصرف التقديري فقط، فالسعر الفعلي يُدخل مع كل راتب
  final double fxRate;
  final String fxDate;

  /// الحد الأدنى للرصيد الذي يُنبَّه عند الاقتراب منه
  final double reserve;

  /// نسب البنود (٪ من الراتب). البنود غير الموجودة تأخذ النسبة الافتراضية
  final Map<String, double>? pct;
}
