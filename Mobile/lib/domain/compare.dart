// مقارنة تصنيفات المصاريف بين شهرين، مطابقة لـ compareCategories في نسخة الويب.
import 'finance.dart';
import 'models.dart';

class CategoryCompare {
  const CategoryCompare({
    required this.name,
    required this.current,
    required this.previous,
    required this.diff,
    required this.pct,
  });

  final String name;
  final double current;
  final double previous;
  final double diff;

  /// null إذا كانت قيمة الشهر السابق صفراً
  final double? pct;
}

/// أكبر التصنيفات في الشهر أو السابق، مرتبة بقيمة الشهر ثم السابق، ومحدودة بعددٍ من الصفوف
List<CategoryCompare> compareCategories(
  Iterable<Transaction> txs,
  String key,
  String prevKey,
  String currency, {
  int limit = 6,
}) {
  final list = txs.toList();
  final now = monthStats(list, key, currency);
  final before = monthStats(list, prevKey, currency);
  final prevByName = {for (final c in before.categories) c.name: c.amount};
  final nowByName = {for (final c in now.categories) c.name: c.amount};
  final names = <String>{...nowByName.keys, ...prevByName.keys};

  final rows = <CategoryCompare>[];
  for (final name in names) {
    final cmp = compareValues(nowByName[name] ?? 0, prevByName[name] ?? 0);
    rows.add(CategoryCompare(
      name: name,
      current: cmp.current,
      previous: cmp.previous,
      diff: cmp.diff,
      pct: cmp.pct,
    ));
  }
  rows.sort((a, b) {
    final byCurrent = b.current.compareTo(a.current);
    return byCurrent != 0 ? byCurrent : b.previous.compareTo(a.previous);
  });
  return rows.take(limit).toList();
}
