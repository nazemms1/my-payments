// اختبارات محلل الجمل العربية، منقولة من tests/parser.test.js في نسخة الويب.
import 'package:flutter_test/flutter_test.dart';
import 'package:my_payments/domain/models.dart';
import 'package:my_payments/domain/parser.dart';

void main() {
  test('التصنيف يبقى إن ناسب النوع الجديد، وإلا يصبح «أخرى»', () {
    expect(categoryForType(TxType.expense, 'طعام ومطاعم'), 'طعام ومطاعم');
    expect(categoryForType(TxType.income, 'طعام ومطاعم'), 'أخرى');
    expect(categoryForType(TxType.income, 'راتب'), 'راتب');
    expect(categoryForType(TxType.savings, 'ذهب'), 'ذهب');
  });

  test('مصروف بأرقام مكتوبة بالحروف وتصنيف الغرض', () {
    final r = parseTransaction('صرفت خمسة وعشرين ليرة على الغداء');
    expect(r.type, TxType.expense);
    expect(r.amount, 25);
    expect(r.currency, 'ليرة سورية');
    expect(r.category, 'طعام ومطاعم');
    expect(r.note, 'الغداء');
  });

  test('أرقام هندية وكلمة بقالة', () {
    final r = parseTransaction('٢٥ ليرة بقالة');
    expect(r.amount, 25);
    expect(r.currency, 'ليرة سورية');
    expect(r.category, 'طعام ومطاعم');
    expect(r.type, TxType.expense);
  });

  test('مئة وخمسين مع فاتورة الكهرباء', () {
    final r = parseTransaction('دفعت مئة وخمسين ليرة فاتورة الكهرباء');
    expect(r.amount, 150);
    expect(r.category, 'فواتير وخدمات');
    expect(r.note, 'فاتورة الكهرباء');
  });

  test('دخل: ثلاثة آلاف دولار راتب', () {
    final r = parseTransaction('استلمت ثلاثة آلاف دولار راتب');
    expect(r.type, TxType.income);
    expect(r.amount, 3000);
    expect(r.currency, 'دولار');
    expect(r.category, 'راتب');
  });

  test('شراء ذهب بخمسمية دولار', () {
    final r = parseTransaction('شريت ذهب بخمسمية دولار');
    expect(r.type, TxType.savings);
    expect(r.amount, 500);
    expect(r.currency, 'دولار');
    expect(r.toCurrency, 'ذهب');
    expect(r.toAmount, isNull);
    expect(r.category, 'ذهب');
  });

  test('تصريف: حولت ألف ليرة إلى ثلاثمية دولار', () {
    final r = parseTransaction('حولت ألف ليرة إلى ثلاثمية دولار');
    expect(r.type, TxType.exchange);
    expect(r.amount, 1000);
    expect(r.currency, 'ليرة سورية');
    expect(r.toAmount, 300);
    expect(r.toCurrency, 'دولار');
  });
}
