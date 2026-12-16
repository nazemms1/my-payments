// اختبارات المنطق المالي، منقولة من tests/finance.test.js في نسخة الويب (بعض الحالات فقط).
// تتحقق من أن الحسابات في Dart تعطي النتائج نفسها التي تعطيها الويب.
import 'package:flutter_test/flutter_test.dart';
import 'package:my_payments/domain/finance.dart';
import 'package:my_payments/domain/models.dart';

DateTime d(int y, int m, int day) => DateTime(y, m, day, 12);

const String kMonth = '2026-12';

Transaction tx({
  String id = 't',
  TxType type = TxType.expense,
  double amount = 0,
  String currency = baseCurrency,
  DateTime? date,
  String? item,
  bool isSalary = false,
}) {
  return Transaction(
    id: id,
    type: type,
    amount: amount,
    currency: currency,
    date: date ?? d(2026, 12, 5),
    item: item,
    isSalary: isSalary,
  );
}

void main() {
  group('العملة الأساسية', () {
    test('التحويل إلى الليرة: الليرة كما هي، والدولار بسعر الصرف، وغير القابل للتحويل null', () {
      expect(toBase(5000, baseCurrency, 159), 5000);
      expect(toBase(10, usd, 159), 1590);
      expect(toBase(10, usd, 0), isNull);
      expect(toBase(3, 'ذهب', 159), isNull);
    });

    test('العمليات القديمة بالدولار تُحسب بالسعر الحالي، والجديدة بسعرها المحفوظ، وغير القابل للتحويل يُستبعد', () {
      final txs = [
        tx(id: 'a', amount: 100),
        tx(id: 'b', amount: 10, currency: usd).copyWith(rate: 150),
        tx(id: 'c', amount: 10, currency: usd),
        tx(id: 'd', amount: 4, currency: 'يورو'),
      ];
      final result = toBaseTransactions(txs, 160);
      expect(result.txs.map((t) => t.amount).toList(), [100, 1500, 1600]);
      expect(result.skipped, 1);
      expect(result.txs.every((t) => t.currency == baseCurrency), isTrue);
    });

    test('قيمة المقتنيات: الدولار يُقيَّم، والذهب يُذكر دون قيمة', () {
      final v = holdingsValue({usd: 100, 'ذهب': 5}, 159);
      expect(v.total, 15900);
      expect(v.unvalued, ['ذهب']);
    });
  });

  group('الراتب والتقسيم', () {
    test('توزيع الراتب الافتراضي: 1000$ بسعر 159 = 159000، والنسب 50/30/20', () {
      final p = budgetPlan(salary: 1000 * 159);
      expect(p.salary, 159000);
      expect(p.totalPct, 100);
      expect(p.unallocatedPct, 0);
      final needs = p.groups.firstWhere((g) => g.key == 'needs');
      final wants = p.groups.firstWhere((g) => g.key == 'wants');
      expect(needs.pct, 50);
      expect(needs.amount, 79500);
      expect(wants.pct, 30);
      expect(wants.amount, 47700);
      expect(p.savingsAmount, 31800);
      expect(p.spendAmount, 127200);
      expect(p.items.firstWhere((i) => i.key == 'إيجار وسكن').amount, 38160);
    });

    test('نسب مخصصة: البنود غير المذكورة تأخذ الافتراضي، ويظهر ما لم يُوزَّع', () {
      final p = budgetPlan(salary: 1000, pctMap: {'طعام ومطاعم': 20, 'ادخار': 10});
      expect(p.items.firstWhere((i) => i.key == 'طعام ومطاعم').amount, 200);
      expect(p.items.firstWhere((i) => i.key == 'إيجار وسكن').pct, 24);
      expect(p.savingsAmount, 100);
      expect(p.totalPct, 24 + 20 + 5 + 5 + 3 + 1 + 5 + 3 + 7 + 3 + 12 + 10);
      expect(p.unallocatedPct, 100 - p.totalPct);
    });

    test('الراتب المعتمد: المسجّل أولاً، ثم المتوقع للشهر الحالي، ولا شيء للأشهر الماضية', () {
      final recorded = [tx(id: 's', type: TxType.income, amount: 150000, date: d(2026, 12, 1), isSalary: true)];
      final fromRecorded = salaryBasis(txs: recorded, key: kMonth, todayKey: kMonth, usd: 1000, rate: 159);
      expect(fromRecorded.amount, 150000);
      expect(fromRecorded.source, SalarySource.recorded);
      expect(fromRecorded.fromKey, kMonth);

      final expected = salaryBasis(txs: const [], key: kMonth, todayKey: kMonth, usd: 1000, rate: 159);
      expect(expected.amount, 159000);
      expect(expected.source, SalarySource.expected);

      final past = salaryBasis(txs: const [], key: '2026-11', todayKey: kMonth, usd: 1000, rate: 159);
      expect(past.amount, 0);
      expect(past.source, SalarySource.none);

      final noUsd = salaryBasis(txs: const [], key: kMonth, todayKey: kMonth, usd: 0, rate: 159);
      expect(noUsd.source, SalarySource.none);
    });

    test('حالة البند: أقل من 75 تعني مستقر، ثم تحذير، ثم خطر، ثم تجاوز', () {
      expect(itemState(74, 100), ItemState.ok);
      expect(itemState(75, 100), ItemState.warn);
      expect(itemState(90, 100), ItemState.danger);
      expect(itemState(100, 100), ItemState.over);
      expect(itemState(0, 0), ItemState.none);
      expect(itemState(5, 0), ItemState.over);
    });

    test('استخدام الخطة: الصرف لكل بند، والمصاريف خارج الخطة، وتجاوز التصنيف', () {
      final plan = budgetPlan(salary: 159000);
      final stats = MonthStats(
        income: 0,
        expense: 19040,
        saved: 10000,
        remaining: 0,
        count: 3,
        categories: const [
          CategoryTotal(name: 'طعام ومطاعم', amount: 9540, pct: 50),
          CategoryTotal(name: 'تسوق', amount: 9000, pct: 47),
          CategoryTotal(name: 'رياضة', amount: 500, pct: 3), // ليس بنداً في الخطة
        ],
      );
      final u = planUsage(plan: plan, stats: stats);
      final food = u.items.firstWhere((i) => i.key == 'طعام ومطاعم');
      expect(food.spent, 9540);
      expect(food.usedPct, 50);
      expect(food.state, ItemState.ok);
      expect(u.items.firstWhere((i) => i.key == 'تسوق').state, ItemState.over);
      expect(u.items.firstWhere((i) => i.key == savingsKey).spent, 10000);
      expect(u.plannedSpent, 18540);
      expect(u.unplanned, 500);
      expect(u.groups.firstWhere((g) => g.key == 'needs').spent, 9540);
    });
  });

  group('الشهر والمحفظة', () {
    test('المتبقي بنهاية الشهر يُرحَّل: المرحّل + الدخل - المصاريف', () {
      final txs = [
        tx(id: 'i', type: TxType.income, amount: 1000, date: d(2026, 11, 3)),
        tx(id: 'e', type: TxType.expense, amount: 250, date: d(2026, 11, 9)),
        tx(id: 'j', type: TxType.income, amount: 500, date: d(2026, 12, 2)),
      ];
      final dec = cashLedger(txs, kMonth, baseCurrency);
      expect(dec.opening, 750);
      expect(dec.closing, 1250);
    });

    test('المدخرات مال منفصل: الإيداع ينقص المحفظة ويزيد المدخرات', () {
      // الإيداع هو الاتجاه الافتراضي للحركة الادخارية
      final deposit = tx(
        id: 'sv',
        type: TxType.savings,
        amount: 300,
        date: d(2026, 12, 4),
      );
      expect(walletBalance([deposit], baseCurrency), -300);
      expect(holdingsOf([deposit])[baseCurrency], 300);
    });
  });
}
