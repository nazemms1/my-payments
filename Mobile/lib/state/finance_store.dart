// مخزن البيانات المالية: يشترك في مستندات المستخدم نفسها في Firestore، ويحتفظ بالشهر المعروض،
// ويعيد حساب العرض المشتق عند كل تغيير. ترجمة لـ src/finance/FinanceProvider.tsx.
import 'dart:async';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_core/firebase_core.dart' show FirebaseException;
import 'package:flutter/foundation.dart';

import '../data/converters.dart';
import '../data/repository.dart';
import '../domain/finance.dart';
import '../domain/models.dart';
import '../domain/view.dart';

class FinanceStore extends ChangeNotifier {
  FinanceStore({required this.uid, required FirebaseFirestore db})
      : repo = Repository(db),
        _db = db {
    _subscribe();
  }

  final String uid;
  final FirebaseFirestore _db;
  final Repository repo;

  /// الشهر المعروض بصيغة YYYY-MM
  String month = monthKeyOf(DateTime.now());

  List<Transaction> transactions = const [];
  List<Debt> debts = const [];
  PlanSettings? plan;
  double legacyReserve = 0;
  String? error;

  bool _txLoaded = false;
  bool _debtsLoaded = false;
  bool _planLoaded = false;
  bool _limitsLoaded = false;

  final List<StreamSubscription<dynamic>> _subs = [];
  FinanceView? _view;

  bool get loading => !(_txLoaded && _debtsLoaded && _planLoaded && _limitsLoaded);

  /// العرض المشتق للشهر المعروض، يُحسب مرة عند كل تغيير
  FinanceView get view => _view ??= selectFinanceView(
        transactions: transactions,
        debts: debts,
        plan: plan,
        legacyReserve: legacyReserve,
        month: month,
        today: DateTime.now(),
      );

  void _subscribe() {
    final userDoc = _db.collection('users').doc(uid);

    _subs.add(
      userDoc
          .collection('transactions')
          .orderBy('date', descending: true)
          .snapshots()
          .listen(
        (snap) {
          transactions = snap.docs.map((d) => toTransaction(d.id, d.data())).toList();
          _txLoaded = true;
          _changed();
        },
        onError: (Object e) => _fail(e),
      ),
    );

    _subs.add(
      userDoc.collection('debts').snapshots().listen(
        (snap) {
          debts = snap.docs.map((d) => toDebt(d.id, d.data())).toList();
          _debtsLoaded = true;
          _changed();
        },
        onError: (Object e) => _fail(e),
      ),
    );

    _subs.add(
      userDoc.collection('settings').doc('plan').snapshots().listen(
        (snap) {
          final data = snap.data();
          plan = (snap.exists && data != null) ? toPlanSettings(data) : null;
          _planLoaded = true;
          _changed();
        },
        onError: (Object e) => _fail(e),
      ),
    );

    // الإعدادات القديمة تُقرأ للتوافق فقط، لاستخراج الحد الأدنى للرصيد
    _subs.add(
      userDoc.collection('settings').doc('limits').snapshots().listen(
        (snap) {
          legacyReserve = snap.exists ? legacyReserveOf(snap.data()) : 0;
          _limitsLoaded = true;
          _changed();
        },
        onError: (Object e) => _fail(e),
      ),
    );
  }

  /// عند رفض القراءة نعرض الخطأ ونكمل بقيم فارغة، بدلاً من بقاء الشاشة في وضع التحميل
  void _fail(Object e) {
    error = e is FirebaseException ? dataErrorMessage(e.code) : 'تعذر تحميل البيانات.';
    _txLoaded = true;
    _debtsLoaded = true;
    _planLoaded = true;
    _limitsLoaded = true;
    _changed();
  }

  void _changed() {
    _view = null;
    notifyListeners();
  }

  void setMonth(String key) {
    if (key == month) return;
    month = key;
    _changed();
  }

  void stepMonth(int delta) => setMonth(shiftMonth(month, delta));

  @override
  void dispose() {
    for (final sub in _subs) {
      sub.cancel();
    }
    _subs.clear();
    super.dispose();
  }
}

/// رسالة خطأ مفهومة من رمز خطأ Firestore
String dataErrorMessage(String code) {
  switch (code) {
    case 'permission-denied':
      return 'لا توجد صلاحية. تأكد من تسجيل الدخول ومن نشر قواعد Firestore.';
    case 'unavailable':
    case 'network-request-failed':
      return 'تعذّر الاتصال بالإنترنت. تحقق من الشبكة وحاول مجدداً.';
    default:
      return 'حدث خطأ أثناء الاتصال بقاعدة البيانات.';
  }
}
