// تحويل مستندات Firestore إلى نماذج التطبيق، مع قيم افتراضية آمنة للمستندات القديمة.
// ترجمة لـ src/data/converters.ts في نسخة الويب، والمجموعات نفسها تماماً.
import 'package:cloud_firestore/cloud_firestore.dart';

import '../domain/finance.dart';
import '../domain/models.dart';

DateTime _toDate(Object? value) {
  if (value is Timestamp) return value.toDate();
  if (value is DateTime) return value;
  return DateTime.now();
}

double? _numOrNull(Object? value) {
  if (value == null || value == '') return null;
  if (value is num) return value.toDouble();
  return double.tryParse(value.toString());
}

String? _textOrNull(Object? value) => (value is String && value.isNotEmpty) ? value : null;

double _numOf(Object? value) {
  final n = _numOrNull(value) ?? 0;
  return n.isFinite ? n : 0;
}

Transaction toTransaction(String id, Map<String, dynamic> data) {
  final storedType = enumFromName(TxType.values, data['type'], TxType.expense);
  final debtRoleRaw = data['debtRole'];
  final debtRole = debtRoleRaw == 'open' || debtRoleRaw == 'pay'
      ? enumFromName(DebtRole.values, debtRoleRaw, DebtRole.open)
      : null;
  // المستندات القديمة لا تحمل المصدر ولا الاتجاه: تُعدّ من المحفظة وإيداعاً
  final pocket = data['pocket'] == 'savings' ? Pocket.savings : Pocket.cash;
  final direction = data['direction'] == 'withdraw' ? SavingsDirection.withdraw : SavingsDirection.deposit;
  final currency = _textOrNull(data['currency']) ?? baseCurrency;
  final toCurrency = _textOrNull(data['toCurrency']);
  // الإيداع الذي حُفظ مع عملة مستلمة من المحفظة كان في الواقع تصريفاً، فيُعامل كتصريف
  final isLegacyExchange = storedType == TxType.savings &&
      direction == SavingsDirection.deposit &&
      toCurrency != null &&
      toCurrency != currency &&
      isWalletCurrency(toCurrency);
  final type = isLegacyExchange ? TxType.exchange : storedType;

  return Transaction(
    id: id,
    type: type,
    amount: _numOf(data['amount']),
    currency: currency,
    rate: _numOrNull(data['rate']),
    toAmount: _numOrNull(data['toAmount']),
    toCurrency: toCurrency,
    category: _textOrNull(data['category']) ?? 'أخرى',
    note: data['note'] is String ? data['note'] as String : '',
    date: _toDate(data['date']),
    isDebt: data['isDebt'] == true,
    debtId: _textOrNull(data['debtId']),
    debtRole: debtRole,
    isSalary: data['isSalary'] == true,
    salaryUsd: _numOrNull(data['salaryUsd']),
    pocket: pocket,
    direction: direction,
    item: _textOrNull(data['item']),
  );
}

Debt toDebt(String id, Map<String, dynamic> data) {
  return Debt(
    id: id,
    direction: data['direction'] == 'borrowed' ? DebtDirection.borrowed : DebtDirection.lent,
    person: data['person'] is String ? data['person'] as String : '',
    amount: _numOf(data['amount']),
    currency: _textOrNull(data['currency']) ?? baseCurrency,
    rate: _numOrNull(data['rate']),
    dueDate: data['dueDate'] != null ? _toDate(data['dueDate']) : null,
    note: data['note'] is String ? data['note'] as String : '',
  );
}

PlanSettings toPlanSettings(Map<String, dynamic> data) {
  final rawPct = data['pct'];
  Map<String, double>? pct;
  if (rawPct is Map) {
    pct = {for (final e in rawPct.entries) e.key.toString(): _numOf(e.value)};
  }
  return PlanSettings(
    salaryUsd: _numOf(data['salaryUsd']),
    fxRate: _numOf(data['fxRate']),
    fxDate: _textOrNull(data['fxDate']) ?? '',
    reserve: _numOf(data['reserve']),
    pct: pct,
  );
}

/// الحد الأدنى للرصيد من الإعدادات القديمة (settings/limits) للتوافق مع الحسابات السابقة
double legacyReserveOf(Map<String, dynamic>? limits) {
  final all = limits?['limits'];
  if (all is! Map) return 0;
  final block = all[baseCurrency];
  if (block is! Map) return 0;
  return _numOf(block['reserve']);
}
