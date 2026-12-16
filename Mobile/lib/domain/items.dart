// المخصصات: بنود متكررة مثل «السيارة» أو «الكهرباء»، تُضاف عليها عمليات بمبالغ وتواريخ وملاحظات.
// لا تُخزَّن كمجموعة منفصلة، بل تُستنتج من عمليات المصروف التي تحمل اسم المخصص.
// ترجمة لـ src/lib/items.ts في نسخة الويب.
import 'arabic.dart';
import 'finance.dart';
import 'models.dart';

const int itemMaxLength = 40;

/// اسم المخصص بعد توحيد المسافات وإزالة الفراغات الطرفية
String cleanItemName(String raw) => raw.replaceAll(RegExp(r'\s+'), ' ').trim();

/// مفتاح المقارنة: يتجاهل الحروف الكبيرة والتشكيل وأشكال الألف والياء والتاء المربوطة
String itemKey(String raw) => normalizeArabic(cleanItemName(raw));

class ItemSummary {
  ItemSummary({
    required this.name,
    required this.count,
    required this.total,
    required this.monthCount,
    required this.monthTotal,
    required this.lastDate,
    required this.lastCategory,
  });

  /// الاسم كما كُتب في آخر عملية للمخصص
  String name;

  /// عدد عمليات المخصص في كل الأشهر
  int count;

  /// إجمالي المخصص في كل الأشهر بالليرة. العمليات بعملات لا تُحوَّل تُستبعد من الإجمالي
  double total;

  /// عدد عمليات المخصص في الشهر المعروض
  int monthCount;

  /// إجمالي المخصص في الشهر المعروض بالليرة
  double monthTotal;

  /// تاريخ آخر عملية، ويُستخدم لترتيب المخصصات حسب الاستخدام
  DateTime lastDate;

  /// تصنيف آخر عملية، ليُقترح عند اختيار المخصص
  String lastCategory;
}

/// يجمع عمليات المصروف التي تحمل مخصصاً، لكل مخصص: عدد العمليات والإجمالي بالليرة، وإجمال الشهر المعروض
Map<String, ItemSummary> summarizeItems(Iterable<Transaction> txs, String month, double fxRate) {
  final map = <String, ItemSummary>{};
  for (final tx in txs) {
    if (tx.type != TxType.expense || tx.isDebt || tx.item == null) continue;
    final key = itemKey(tx.item!);
    if (key.isEmpty) continue;

    final base = toBase(tx.amount, tx.currency, (tx.rate != null && tx.rate! > 0) ? tx.rate : fxRate);
    final inMonth = monthKeyOf(tx.date) == month;

    final item = map.putIfAbsent(
      key,
      () => ItemSummary(
        name: cleanItemName(tx.item!),
        count: 0,
        total: 0,
        monthCount: 0,
        monthTotal: 0,
        lastDate: tx.date,
        lastCategory: tx.category,
      ),
    );

    // الاسم والتصنيف المقترح من أحدث عملية، لا من أول عملية تصادفها
    if (!tx.date.isBefore(item.lastDate)) {
      item.lastDate = tx.date;
      item.name = cleanItemName(tx.item!);
      item.lastCategory = tx.category;
    }

    item.count += 1;
    if (base != null) item.total += base;
    if (inMonth) {
      item.monthCount += 1;
      if (base != null) item.monthTotal += base;
    }
  }
  return map;
}

/// المخصص الموجود الذي يطابق الاسم المكتوب، أو null إن كان الاسم جديداً
ItemSummary? findItem(String raw, Iterable<ItemSummary> items) {
  final key = itemKey(raw);
  if (key.isEmpty) return null;
  for (final item in items) {
    if (itemKey(item.name) == key) return item;
  }
  return null;
}

/// الاسم الذي يُحفظ به المخصص: إن طابق مخصصاً موجوداً يُستخدم اسمه الأصلي، وإلا الاسم بعد التنظيف
String? resolveItemName(String raw, Iterable<ItemSummary> items) {
  final name = cleanItemName(raw);
  if (name.isEmpty) return null;
  return findItem(name, items)?.name ?? name;
}
