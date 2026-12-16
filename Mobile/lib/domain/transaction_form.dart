// قواعد نموذج العملية: تُستخدم في نافذة العملية وفي مسودات التسجيل الصوتي.
// ترجمة لـ src/lib/transactionForm.ts في نسخة الويب.
import 'parser.dart';
import 'finance.dart';
import 'items.dart';
import 'models.dart';

/// حقول النموذج كما يكتبها المستخدم (نصوص)
class TransactionFormValues {
  TransactionFormValues({
    required this.type,
    this.amount = '',
    this.currency = baseCurrency,
    this.rate = '',
    this.toAmount = '',
    this.toCurrency = '',
    this.category = '',
    this.note = '',
    required this.date,
    this.pocket = Pocket.cash,
    this.direction = SavingsDirection.deposit,
    this.item = '',
  });

  TxType type;
  String amount;
  String currency;
  String rate;
  String toAmount;
  String toCurrency;
  String category;
  String note;

  /// تاريخ العملية (تاريخ فقط)
  DateTime date;

  /// للمصروف: هل يُدفع من المحفظة أو من المدخرات
  Pocket pocket;

  /// للمدخرات: إيداع أو سحب. وللتسوية: زيادة أو نقص في الرصيد
  SavingsDirection direction;

  /// للمصروف: اسم المخصص، فارغ إن لم يُختر مخصص
  String item;

  TransactionFormValues copy() => TransactionFormValues(
        type: type,
        amount: amount,
        currency: currency,
        rate: rate,
        toAmount: toAmount,
        toCurrency: toCurrency,
        category: category,
        note: note,
        date: date,
        pocket: pocket,
        direction: direction,
        item: item,
      );
}

/// عملية جاهزة للحفظ
class TransactionInput {
  const TransactionInput({
    required this.type,
    required this.amount,
    required this.currency,
    required this.rate,
    required this.toAmount,
    required this.toCurrency,
    required this.category,
    required this.note,
    required this.date,
    required this.pocket,
    required this.direction,
    required this.item,
  });

  final TxType type;
  final double amount;
  final String currency;
  final double? rate;
  final double? toAmount;
  final String? toCurrency;
  final String category;
  final String note;
  final DateTime date;
  final Pocket pocket;
  final SavingsDirection direction;
  final String? item;
}

/// الحقول التي يمكن أن تحمل خطأً، ليُعرض الخطأ بجوارها
enum TransactionField { type, amount, currency, rate, toAmount, toCurrency, item, date }

class FieldError {
  const FieldError(this.field, this.message);
  final TransactionField field;
  final String message;
}

class BuildResult {
  const BuildResult.ok(TransactionInput this.value) : error = null;
  const BuildResult.fail(String this.error) : value = null;

  final TransactionInput? value;
  final String? error;

  bool get ok => value != null;
}

const List<TxType> _types = TxType.values;

/// الرقم من النص، أو NaN إن كان فارغاً أو غير صالح
double _num(String raw) {
  final trimmed = raw.trim();
  if (trimmed.isEmpty) return double.nan;
  return double.tryParse(trimmed) ?? double.nan;
}

bool _gt0(double value) => value > 0;

/// السحب من المدخرات: المبلغ يخرج بالعملة المحفوظة، والمستلم يدخل المحفظة بالليرة
bool _isWithdraw(TransactionFormValues values) =>
    values.type == TxType.savings && values.direction == SavingsDirection.withdraw;

/// كل الأخطاء في النموذج دفعة واحدة، بترتيب الحقول، ليظهر كل خطأ بجوار حقله
List<FieldError> validateTransaction(TransactionFormValues values, DateTime? date) {
  final errors = <FieldError>[];
  if (!_types.contains(values.type)) errors.add(const FieldError(TransactionField.type, 'اختر نوع العملية'));

  final amount = _num(values.amount);
  if (!_gt0(amount)) errors.add(const FieldError(TransactionField.amount, 'أدخل مبلغاً أكبر من صفر'));

  final currency = values.currency.trim();
  if (currency.isEmpty) errors.add(const FieldError(TransactionField.currency, 'أدخل العملة'));

  final withdraw = _isWithdraw(values);
  final exchange = values.type == TxType.exchange;
  final adjustment = values.type == TxType.adjustment;
  // سعر الصرف لا يُطلب من السحب ولا من التصريف ولا من التسوية
  if (currency == usd && !withdraw && !exchange && !adjustment && !_gt0(_num(values.rate))) {
    errors.add(const FieldError(TransactionField.rate, 'أدخل سعر الصرف'));
  }

  if (withdraw) {
    if (!_gt0(_num(values.toAmount))) {
      errors.add(const FieldError(TransactionField.toAmount, 'أدخل المبلغ الذي استلمته بالليرة'));
    }
  } else if (exchange) {
    if (!_gt0(_num(values.toAmount))) {
      errors.add(const FieldError(TransactionField.toAmount, 'أدخل المبلغ الذي استلمته'));
    }
    final toCurrency = values.toCurrency.trim();
    if (toCurrency.isEmpty) {
      errors.add(const FieldError(TransactionField.toCurrency, 'أدخل العملة التي استلمتها'));
    } else if (toCurrency == currency) {
      errors.add(const FieldError(TransactionField.toCurrency, 'اختر عملة مختلفة عن عملة ما دفعته'));
    }
  } else if (values.type == TxType.savings) {
    // الأصل المشترى بالمبلغ (مثل الذهب) فقط. تصريف الليرة والدولار له خانته الخاصة
    final toAmountRaw = values.toAmount.trim();
    final toAmount = toAmountRaw.isEmpty ? null : double.tryParse(toAmountRaw);
    final toCurrency = values.toCurrency.trim();
    if (toAmount != null && !(toAmount >= 0)) {
      errors.add(const FieldError(TransactionField.toAmount, 'المبلغ المستلم غير صحيح'));
    }
    if (toAmount != null && toAmount > 0 && toCurrency.isEmpty) {
      errors.add(const FieldError(TransactionField.toCurrency, 'أدخل عملة المبلغ المستلم'));
    }
    if (toCurrency.isNotEmpty && isWalletCurrency(toCurrency)) {
      errors.add(const FieldError(TransactionField.toCurrency, 'للصرف بين الليرة والدولار استخدم «صرف عملة»'));
    }
  }

  if (values.type == TxType.expense && cleanItemName(values.item).length > itemMaxLength) {
    errors.add(FieldError(TransactionField.item, 'اسم المخصص لا يزيد على $itemMaxLength حرفاً'));
  }

  if (date == null || date.year < 1) {
    errors.add(const FieldError(TransactionField.date, 'اختر التاريخ'));
  }

  return errors;
}

/// يتحقق من النموذج ويعيد العملية الجاهزة، أو رسالة الخطأ الأولى
BuildResult buildTransaction(TransactionFormValues values, DateTime? date) {
  final errors = validateTransaction(values, date);
  if (errors.isNotEmpty) return BuildResult.fail(errors.first.message);

  final amount = _num(values.amount);
  final currency = values.currency.trim();
  final isSavings = values.type == TxType.savings;
  final exchange = values.type == TxType.exchange;
  final adjustment = values.type == TxType.adjustment;
  final withdraw = _isWithdraw(values);

  double? toAmount;
  String? toCurrency;
  if (withdraw) {
    toAmount = _num(values.toAmount);
    toCurrency = baseCurrency;
  } else if (exchange) {
    toAmount = _num(values.toAmount);
    toCurrency = values.toCurrency.trim();
  } else if (isSavings) {
    final raw = values.toAmount.trim();
    final received = raw.isEmpty ? null : double.tryParse(raw);
    toAmount = (received != null && received > 0) ? received : null;
    toCurrency = toAmount != null ? (values.toCurrency.trim().isEmpty ? null : values.toCurrency.trim()) : null;
  }

  // سعر الصرف: في التصريف يُحسب من المبلغين، وفي السحب من المستلم، وفي الإيداع يُدخله المستخدم
  double? rate;
  if (exchange) {
    rate = (toAmount != null && toCurrency != null) ? exchangeRate(amount, currency, toAmount, toCurrency) : null;
  } else if (currency == usd && !adjustment) {
    rate = withdraw ? toAmount! / amount : _num(values.rate);
  }

  final type = values.type;
  return BuildResult.ok(TransactionInput(
    type: type,
    amount: amount,
    currency: currency,
    rate: rate,
    toAmount: toAmount,
    toCurrency: toCurrency,
    category: categoryForType(type, values.category),
    note: values.note.trim(),
    date: date!,
    // التسوية تحفظ مصدرها: تسوية المدخرات لا تنتقل إلى المحفظة عند التعديل
    pocket: (type == TxType.expense || type == TxType.adjustment) ? values.pocket : Pocket.cash,
    direction: (isSavings || adjustment) ? values.direction : SavingsDirection.deposit,
    item: type == TxType.expense ? (cleanItemName(values.item).isEmpty ? null : cleanItemName(values.item)) : null,
  ));
}

/// قيمة المبلغ بالليرة السورية بسعر النموذج، وتُعرض كتلميح للمستخدم
double? baseHint(String amount, String currency, String rate) {
  final a = double.tryParse(amount.trim());
  if (a == null || !(a > 0)) return null;
  return toBase(a, currency.trim(), double.tryParse(rate.trim()));
}

/// نموذج فارغ لعملة جديدة من نوع محدد
TransactionFormValues emptyTransactionValues(TxType type, double fxRate, DateTime date) {
  return TransactionFormValues(
    type: type,
    rate: fxRate.toString(),
    category: categoriesFor(type).first,
    date: date,
  );
}

/// نموذج لتعديل عملية موجودة
TransactionFormValues valuesFromTransaction(Transaction tx, double fxRate) {
  final withdraw = tx.type == TxType.savings && tx.direction == SavingsDirection.withdraw;
  return TransactionFormValues(
    type: tx.type,
    // في السحب يُعرض المبلغ بعملة المدخرات، والمستلم بالليرة
    amount: _plain(tx.amount),
    currency: tx.currency,
    rate: (tx.rate != null && tx.rate! > 0) ? _plain(tx.rate!) : _plain(fxRate),
    toAmount: tx.toAmount == null ? '' : _plain(tx.toAmount!),
    toCurrency: withdraw ? baseCurrency : (tx.toCurrency ?? ''),
    category: tx.category,
    note: tx.note,
    date: tx.date,
    pocket: tx.pocket,
    direction: tx.direction,
    item: tx.item ?? '',
  );
}

/// نموذج من جملة منطوقة أو مكتوبة بعد تحليلها
TransactionFormValues valuesFromParsed(ParsedTransaction parsed, double fxRate, DateTime date) {
  final currency = parsed.currency ?? baseCurrency;
  return TransactionFormValues(
    type: parsed.type,
    amount: parsed.amount == null ? '' : _plain(parsed.amount!),
    currency: currency,
    rate: currency == usd ? _plain(fxRate) : '',
    toAmount: parsed.toAmount == null ? '' : _plain(parsed.toAmount!),
    toCurrency: parsed.toCurrency ?? '',
    category: parsed.category,
    note: parsed.note,
    date: date,
  );
}

/// رقم بلا أصفار زائدة، مثل 25 لا 25.0
String _plain(double value) {
  if (value == value.roundToDouble()) return value.toInt().toString();
  return value.toString();
}
