// عمليات الكتابة إلى Firestore. كل دالة تأخذ معرّف المستخدم وتعمل على مساره وحده.
// ترجمة لـ src/data/repository.ts، والحقول المكتوبة مطابقة لنسخة الويب تماماً حتى تقبلها قواعد الأمان.
import 'package:cloud_firestore/cloud_firestore.dart';

import '../domain/finance.dart';
import '../domain/models.dart';
import '../domain/transaction_form.dart';

class Repository {
  Repository(this._db);

  final FirebaseFirestore _db;

  CollectionReference<Map<String, dynamic>> _txCol(String uid) =>
      _db.collection('users').doc(uid).collection('transactions');

  CollectionReference<Map<String, dynamic>> _debtCol(String uid) =>
      _db.collection('users').doc(uid).collection('debts');

  DocumentReference<Map<String, dynamic>> _planRef(String uid) =>
      _db.collection('users').doc(uid).collection('settings').doc('plan');

  /// حقول العملية كما تُكتب في المستند
  Map<String, dynamic> _transactionFields(TransactionInput input) {
    return {
      'type': input.type.name,
      'amount': input.amount,
      'currency': input.currency,
      'rate': input.currency == usd ? input.rate : null,
      'toAmount': input.toAmount,
      'toCurrency': input.toCurrency,
      'category': input.category,
      'note': input.note,
      'date': Timestamp.fromDate(input.date),
      'pocket': input.pocket.name,
      'direction': input.direction.name,
      'item': input.item,
    };
  }

  Future<void> createTransaction(String uid, TransactionInput input) async {
    await _txCol(uid).add({..._transactionFields(input), 'createdAt': FieldValue.serverTimestamp()});
  }

  Future<void> updateTransaction(String uid, String id, TransactionInput input) async {
    await _txCol(uid).doc(id).update(_transactionFields(input));
  }

  /// يحفظ مجموعة عمليات دفعة واحدة، فإما تُحفظ كلها أو لا شيء
  Future<void> createTransactions(String uid, List<TransactionInput> inputs) async {
    final batch = _db.batch();
    for (final input in inputs) {
      batch.set(_txCol(uid).doc(), {..._transactionFields(input), 'createdAt': FieldValue.serverTimestamp()});
    }
    await batch.commit();
  }

  Future<void> deleteTransaction(String uid, String id) async {
    await _txCol(uid).doc(id).delete();
  }

  // ---------- الراتب ----------

  Future<void> saveSalary({
    required String uid,
    required double usd,
    required double rate,
    required DateTime date,
    String? editingId,
  }) async {
    final payload = <String, dynamic>{
      'type': 'income',
      'amount': (usd * rate * 100).roundToDouble() / 100,
      'currency': baseCurrency,
      'rate': rate,
      'salaryUsd': usd,
      'toAmount': null,
      'toCurrency': null,
      'category': 'راتب',
      'note': 'راتب $usd دولار بسعر $rate',
      'date': Timestamp.fromDate(date),
      'isSalary': true,
    };
    if (editingId != null) {
      await _txCol(uid).doc(editingId).update(payload);
    } else {
      await _txCol(uid).add({...payload, 'createdAt': FieldValue.serverTimestamp()});
    }
  }

  // ---------- الديون ----------

  /// نص الحركة النقدية المرتبطة بالدين
  static String debtCashNote(DebtDirection direction, String person) =>
      direction == DebtDirection.lent ? 'إقراض: $person' : 'اقتراض من: $person';

  Map<String, dynamic> _debtFields(DebtInput input) {
    return {
      'direction': input.direction.name,
      'person': input.person,
      'amount': input.amount,
      'currency': input.currency,
      // الدين يبقى بعملته، ولا يُحفظ معه سعر صرف
      'rate': null,
      'dueDate': input.dueDate != null ? Timestamp.fromDate(input.dueDate!) : null,
      'note': input.note,
    };
  }

  /// الحركة النقدية للدين: مصروف عند الإقراض، ودخل عند الاقتراض
  Map<String, dynamic> _cashFields(DebtInput input, String debtId) {
    return {
      'type': input.direction == DebtDirection.lent ? 'expense' : 'income',
      'amount': input.amount,
      'currency': input.currency,
      'rate': null,
      'toAmount': null,
      'toCurrency': null,
      'category': 'أخرى',
      'note': debtCashNote(input.direction, input.person),
      'date': Timestamp.now(),
      'isDebt': true,
      'debtId': debtId,
      'debtRole': 'open',
    };
  }

  Future<void> createDebt(String uid, DebtInput input, {required bool moveCash}) async {
    final debtRef = _debtCol(uid).doc();
    final batch = _db.batch();
    batch.set(debtRef, {..._debtFields(input), 'createdAt': FieldValue.serverTimestamp()});
    if (moveCash) {
      batch.set(_txCol(uid).doc(), {..._cashFields(input, debtRef.id), 'createdAt': FieldValue.serverTimestamp()});
    }
    await batch.commit();
  }

  /// تعديل الدين مع إضافة الحركة النقدية أو تعديلها أو حذفها حسب الخيار
  Future<void> updateDebt(
    String uid,
    String id,
    DebtInput input, {
    required bool moveCash,
    required Transaction? openCash,
  }) async {
    final batch = _db.batch();
    batch.update(_debtCol(uid).doc(id), _debtFields(input));
    final action = cashEntryAction(hasOpenEntry: openCash != null, moveCash: moveCash);
    if (action == CashEntryAction.update && openCash != null) {
      // نحدّث الحقول الظاهرة فقط، فيبقى تاريخ الحركة الأصلي كما هو
      final cash = _cashFields(input, id);
      batch.update(_txCol(uid).doc(openCash.id), {
        'type': cash['type'],
        'amount': cash['amount'],
        'currency': cash['currency'],
        'rate': cash['rate'],
        'note': cash['note'],
      });
    } else if (action == CashEntryAction.create) {
      batch.set(_txCol(uid).doc(), {..._cashFields(input, id), 'createdAt': FieldValue.serverTimestamp()});
    } else if (action == CashEntryAction.delete && openCash != null) {
      batch.delete(_txCol(uid).doc(openCash.id));
    }
    await batch.commit();
  }

  /// يحذف الدين وكل حركاته المرتبطة به من المحفظة
  Future<void> deleteDebt(String uid, String id, List<String> linkedTxIds) async {
    final batch = _db.batch();
    batch.delete(_debtCol(uid).doc(id));
    for (final txId in linkedTxIds) {
      batch.delete(_txCol(uid).doc(txId));
    }
    await batch.commit();
  }

  /// تسجيل سداد على دين: مقبوض عند الإقراض، ومدفوع عند الاقتراض
  Future<void> recordPayment({
    required String uid,
    required Debt debt,
    required double amount,
    required DateTime date,
    Pocket pocket = Pocket.cash,
  }) async {
    final lent = debt.direction == DebtDirection.lent;
    await _txCol(uid).add({
      'type': lent ? 'income' : 'expense',
      'amount': amount,
      'currency': debt.currency,
      'rate': null,
      'toAmount': null,
      'toCurrency': null,
      'category': 'أخرى',
      'note': lent ? 'سداد من: ${debt.person}' : 'سداد إلى: ${debt.person}',
      'date': Timestamp.fromDate(date),
      'isDebt': true,
      'debtId': debt.id,
      'debtRole': 'pay',
      'pocket': lent ? 'cash' : pocket.name,
      'direction': 'deposit',
      'createdAt': FieldValue.serverTimestamp(),
    });
  }

  /// تغيير مصدر سداد دين عليك: من المحفظة أو من المدخرات. لا يتغير غير المصدر
  Future<void> setPaymentSource(String uid, String id, Pocket pocket) async {
    await _txCol(uid).doc(id).update({'pocket': pocket.name});
  }

  // ---------- الإعدادات ----------

  Future<void> savePlanSettings(String uid, PlanSettings settings) async {
    await _planRef(uid).set(
      {
        'salaryUsd': settings.salaryUsd,
        'fxRate': settings.fxRate,
        'fxDate': settings.fxDate,
        'reserve': settings.reserve,
        'pct': settings.pct ?? {},
      },
      SetOptions(merge: true),
    );
  }
}

/// بيانات الدين كما يكتبها المستخدم
class DebtInput {
  const DebtInput({
    required this.direction,
    required this.person,
    required this.amount,
    required this.currency,
    required this.dueDate,
    required this.note,
  });

  final DebtDirection direction;
  final String person;
  final double amount;
  final String currency;
  final DateTime? dueDate;
  final String note;
}
