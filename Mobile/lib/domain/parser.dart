// يحوّل جملة عربية (منطوقة أو مكتوبة) إلى عملية مالية منظّمة: النوع، المبلغ، العملة، التصنيف، والغرض.
// ترجمة لـ src/lib/parser.ts في نسخة الويب، منطق خالص بلا واجهة.
import 'arabic.dart';
import 'models.dart';

// ---------- التصنيفات ----------

const List<MapEntry<String, List<String>>> _expenseCategories = [
  MapEntry('طعام ومطاعم', ['اكل', 'طعام', 'مطعم', 'مطاعم', 'بقالة', 'سوبرماركت', 'قهوة', 'كافيه', 'غداء', 'عشاء', 'فطور', 'وجبة', 'شاورما', 'بيتزا', 'مخبز', 'خضار', 'فواكه', 'مشروبات', 'خبز', 'فرن', 'فلافل', 'سندويشة', 'سندويش', 'بوظة', 'حلويات', 'عصير', 'ماركت']),
  MapEntry('مواصلات', ['مواصلات', 'بنزين', 'وقود', 'تاكسي', 'اوبر', 'كريم', 'سيارة', 'صيانة', 'باص', 'قطار', 'مترو', 'بترول', 'موقف', 'سرفيس', 'سرفس', 'كازية', 'تكسي']),
  MapEntry('فواتير وخدمات', ['فاتورة', 'فواتير', 'كهرباء', 'ماء', 'مويه', 'انترنت', 'نت', 'جوال', 'اتصالات', 'شحن', 'خدمات', 'كهربا', 'مازوت', 'غاز', 'مي', 'تلفون', 'موبايل']),
  MapEntry('إيجار وسكن', ['ايجار', 'اجار', 'سكن', 'شقة']),
  MapEntry('تسوق', ['تسوق', 'مول', 'متجر', 'سوق', 'مشتريات', 'دكان', 'بسطة']),
  MapEntry('ملابس', ['ملابس', 'لبس', 'حذاء', 'جزمة', 'قميص', 'بنطلون', 'فستان']),
  MapEntry('صحة', ['دواء', 'ادوية', 'صيدلية', 'دكتور', 'طبيب', 'مستشفى', 'عيادة', 'صحة', 'تحليل', 'دوا']),
  MapEntry('ترفيه وسفر', ['سينما', 'ترفيه', 'لعب', 'رحلة', 'سفر', 'فندق', 'تذكرة', 'تذاكر', 'حفلة', 'سهرة', 'نرجيلة']),
  MapEntry('تعليم', ['تعليم', 'دورة', 'كورس', 'كتاب', 'كتب', 'مدرسة', 'جامعة', 'قرطاسية']),
  MapEntry('هدايا', ['هدية', 'هدايا', 'عيدية']),
];

/// التصنيفات المتاحة في القائمة المنسدلة حسب النوع
const Map<TxType, List<String>> _categoryList = {
  TxType.expense: [
    'طعام ومطاعم', 'مواصلات', 'فواتير وخدمات', 'إيجار وسكن', 'تسوق', 'ملابس', 'صحة', 'ترفيه وسفر', 'تعليم', 'هدايا', 'أخرى',
  ],
  TxType.income: ['راتب', 'دخل إضافي', 'أخرى'],
  TxType.savings: ['ادخار عام', 'ذهب', 'أخرى'],
  TxType.exchange: ['تصريف عملة'],
  TxType.adjustment: ['تسوية الرصيد'],
};

List<String> categoriesFor(TxType type) => _categoryList[type] ?? const [];

/// التصنيف بعد تغيير نوع العملية يدوياً: يبقى إن كان مناسباً للنوع الجديد، وإلا يصبح «أخرى»
String categoryForType(TxType type, String category) {
  final list = categoriesFor(type);
  if (list.contains(category)) return category;
  return list.isEmpty ? '' : list.last;
}

// ---------- العملات والكلمات الدالة ----------

final Map<String, String> _currencies = {};

void _addCurrency(String label, List<String> words) {
  for (final w in words) {
    _currencies[normalizeArabic(w)] = label;
  }
}

void _initCurrencies() {
  if (_currencies.isNotEmpty) return;
  _addCurrency('ليرة سورية', ['ليرة', 'ليرات', 'ل.س']);
  _addCurrency('دولار', ['دولار', 'دولارات', 'دولارا', r'$', 'usd']);
}

const List<String> _savingsWords = ['ادخار', 'ادخرت', 'مدخرات', 'مدخراتي', 'توفير', 'وفرت', 'حطيت', 'تصريف', 'صرف عملة', 'صرفت عملة'];
const List<String> _incomeWords = [
  'راتب', 'راتبي', 'معاش', 'معاشي', 'دخل', 'استلمت', 'استلام', 'وصلني', 'وصلتني', 'ايداع', 'اودعت', 'اضفت', 'حولوا', 'مكافأة', 'ايراد', 'ربح', 'قبضت', 'قبضنا', 'جتني', 'جاني', 'حولتلي',
];
const List<String> _buyWords = ['شريت', 'اشتريت', 'شراء', 'اشتري'];
const List<String> _convertWords = ['حولت', 'تحويل', 'صرفت', 'بدلت'];
const List<String> _goldWords = ['ذهب', 'جرام', 'سبيكة'];
const List<String> _salaryWords = ['راتب', 'راتبي', 'معاش', 'معاشي'];

/// كلمات تُحذف من "الغرض" لأنها أفعال أو حروف جر
final Set<String> _stopWords = {
  'صرفت', 'صرف', 'دفعت', 'دفع', 'شريت', 'اشتريت', 'على', 'عن', 'في', 'من',
  'الى', 'ب', 'ل', 'و', 'حولت', 'ادخرت', 'استلمت', 'وصلني', 'اضفت', 'سعودي', 'سعودية', 'سورية', 'سوري', 'امريكي', 'أمريكي', 'قبضت', 'بدلت',
}.map(normalizeArabic).toSet();

// ---------- الأدوات الداخلية ----------

const List<String> _prefixes = ['وال', 'بال', 'فال', 'وبال', 'ال', 'وب', 'و', 'ب', 'ل', 'ف'];
const List<String> _numberPrefixes = ['وب', 'و', 'ب'];

/// كلمة واحدة مع أشكالها بدون أدوات الربط (ال، و، ب...) مثل: بالبنزين ← البنزين ← بنزين
List<String> _variantsOf(String norm) {
  final out = [norm];
  for (final p in _prefixes) {
    if (norm.startsWith(p) && norm.length - p.length >= 2) out.add(norm.substring(p.length));
  }
  return out;
}

List<String> _numberCandidates(String norm) {
  final out = [norm];
  for (final p in _numberPrefixes) {
    if (norm.startsWith(p) && norm.length - p.length >= 2) out.add(norm.substring(p.length));
  }
  return out;
}

bool _hasTerm(List<String> norms, String term) {
  final parts = normalizeArabic(term).split(' ');
  if (parts.length > 1) {
    for (var i = 0; i < norms.length; i++) {
      var all = true;
      for (var j = 0; j < parts.length; j++) {
        if (i + j >= norms.length || norms[i + j] != parts[j]) {
          all = false;
          break;
        }
      }
      if (all) return true;
    }
    return false;
  }
  for (final n in norms) {
    if (_variantsOf(n).contains(parts[0])) return true;
  }
  return false;
}

bool _hasAny(List<String> norms, List<String> terms) => terms.any((t) => _hasTerm(norms, t));

String? _currencyOf(String norm) {
  _initCurrencies();
  for (final v in _variantsOf(norm)) {
    final label = _currencies[v];
    if (label != null) return label;
  }
  return null;
}

/// تقسيم النص إلى كلمات مع الحفاظ على شكلها الأصلي (للعرض في الغرض)
List<String> _tokenize(String text) {
  final cleaned = toWesternDigits(text)
      .replaceAll(RegExp('[ً-ٰ]'), '') // إزالة التشكيل أولاً حتى لا تنكسر الكلمات
      .replaceAllMapped(RegExp(r'(\d),(?=\d{3}(?!\d))'), (m) => m[1]!) // 1,500 ← 1500
      .replaceAllMapped(RegExp(r'([$€])'), (m) => ' ${m[1]} ')
      .replaceAllMapped(RegExp(r'(\d)([^\d\s.$€])'), (m) => '${m[1]} ${m[2]}') // 25ريال ← 25 ريال
      .replaceAllMapped(RegExp(r'([^\d\s.$€])(\d)'), (m) => '${m[1]} ${m[2]}')
      .replaceAll(RegExp(r'[^\p{L}\p{N}\s.$€]+', unicode: true), ' ');
  return cleaned
      .split(RegExp(r'\s+'))
      .map((t) => t.replaceAll(RegExp(r'^\.+|\.+$'), ''))
      .where((t) => t.isNotEmpty)
      .toList();
}

// ---------- قراءة الأرقام ----------

enum _NumberKind { add, hundred, thousand }

class _NumberMatch {
  const _NumberMatch(this.kind, this.value, this.length);
  final _NumberKind kind;
  final double value;
  final int length;
}

Map<String, double>? _unitsMap;
Map<String, double>? _teensMap;
Map<String, double>? _tensMap;
Map<String, double>? _hundredsMap;
Map<String, double>? _twoThousandsMap;

Map<String, double> _buildNumberMap(List<MapEntry<List<String>, double>> entries) {
  final map = <String, double>{};
  for (final entry in entries) {
    for (final word in entry.key) {
      map[normalizeArabic(word)] = entry.value;
    }
  }
  return map;
}

void _initNumbers() {
  if (_unitsMap != null) return;
  _unitsMap = _buildNumberMap([
    MapEntry(['واحد', 'واحدة'], 1),
    MapEntry(['اثنين', 'اثنان', 'اثنتين', 'اتنين', 'اتنان', 'اتنتين', 'اثنا', 'اثني'], 2),
    MapEntry(['ثلاثة', 'ثلاث', 'تلاتة', 'تلات'], 3),
    MapEntry(['أربعة', 'أربع'], 4),
    MapEntry(['خمسة', 'خمس'], 5),
    MapEntry(['ستة', 'ست'], 6),
    MapEntry(['سبعة', 'سبع'], 7),
    MapEntry(['ثمانية', 'ثمان', 'تمانية', 'تمان'], 8),
    MapEntry(['تسعة', 'تسع'], 9),
    MapEntry(['عشرة', 'عشر'], 10),
  ]);
  // الأرقام 11-19 باللهجة الشامية: حداشر، تلتاشر، خمستاشر...
  _teensMap = _buildNumberMap([
    MapEntry(['حداشر', 'احداشر'], 11),
    MapEntry(['اتناشر', 'اثناشر'], 12),
    MapEntry(['تلتاشر', 'ثلاثتاشر'], 13),
    MapEntry(['اربعتاشر', 'أربعتاشر'], 14),
    MapEntry(['خمستاشر'], 15),
    MapEntry(['ستاشر'], 16),
    MapEntry(['سبعتاشر'], 17),
    MapEntry(['تمنتاشر', 'ثمنتاشر'], 18),
    MapEntry(['تسعتاشر'], 19),
  ]);
  _tensMap = _buildNumberMap([
    MapEntry(['عشرين'], 20),
    MapEntry(['ثلاثين', 'تلاتين'], 30),
    MapEntry(['أربعين'], 40),
    MapEntry(['خمسين'], 50),
    MapEntry(['ستين'], 60),
    MapEntry(['سبعين'], 70),
    MapEntry(['ثمانين'], 80),
    MapEntry(['تسعين'], 90),
  ]);
  _hundredsMap = _buildNumberMap([
    MapEntry(['مئتين', 'مائتين', 'ميتين'], 200),
    MapEntry(['ثلاثمائة', 'ثلاثمية', 'تلتمية', 'تلتمائة'], 300),
    MapEntry(['أربعمائة', 'أربعمية'], 400),
    MapEntry(['خمسمائة', 'خمسمية'], 500),
    MapEntry(['ستمائة', 'ستمية'], 600),
    MapEntry(['سبعمائة', 'سبعمية'], 700),
    MapEntry(['ثمانمائة', 'ثمانمية'], 800),
    MapEntry(['تسعمائة', 'تسعمية'], 900),
  ]);
  _twoThousandsMap = _buildNumberMap([
    MapEntry(['ألفين', 'ألفان'], 2000),
  ]);
}

const List<String> _hundredMultWords = ['مئة', 'مائة', 'مية', 'ميت'];
const List<String> _thousandMultWords = ['ألف', 'آلاف'];

_NumberMatch? _matchNumberAt(List<String> tokens, int i) {
  _initNumbers();
  final word = normalizeArabic(tokens[i]);
  final next = i + 1 < tokens.length ? normalizeArabic(tokens[i + 1]) : '';
  final nextIsTen = next == 'عشر' || next == 'عشره';

  for (final c in _numberCandidates(word)) {
    if (RegExp(r'^\d+(\.\d+)?$').hasMatch(c)) {
      return _NumberMatch(_NumberKind.add, double.parse(c), 1);
    }
    if (nextIsTen && (c == 'احد' || c == 'احدي')) return const _NumberMatch(_NumberKind.add, 11, 2);
    if (_unitsMap!.containsKey(c)) {
      final v = _unitsMap![c]!;
      // "خمسة عشر" = 15
      return nextIsTen && v <= 9 ? _NumberMatch(_NumberKind.add, v + 10, 2) : _NumberMatch(_NumberKind.add, v, 1);
    }
    if (_tensMap!.containsKey(c)) return _NumberMatch(_NumberKind.add, _tensMap![c]!, 1);
    if (_teensMap!.containsKey(c)) return _NumberMatch(_NumberKind.add, _teensMap![c]!, 1);
    if (_hundredsMap!.containsKey(c)) return _NumberMatch(_NumberKind.add, _hundredsMap![c]!, 1);
    if (_twoThousandsMap!.containsKey(c)) return const _NumberMatch(_NumberKind.add, 2000, 1);
    if (_hundredMultWords.map(normalizeArabic).contains(c)) return const _NumberMatch(_NumberKind.hundred, 0, 1);
    if (_thousandMultWords.map(normalizeArabic).contains(c)) return const _NumberMatch(_NumberKind.thousand, 0, 1);
  }
  return null;
}

class _NumberGroup {
  _NumberGroup(this.value, this.start, this.end);
  final double value;
  final int start;
  final int end;
}

// يقرأ مجموعة أرقام متتالية: "ثلاثة آلاف و خمسمية" = 3500
_NumberGroup _readNumberGroup(List<String> tokens, int start) {
  var total = 0.0;
  var current = 0.0;
  var i = start;
  var end = start;

  while (i < tokens.length) {
    final m = _matchNumberAt(tokens, i);
    if (m == null) {
      // "و" بين رقمين مثل: خمسة و عشرين
      final isJoiner = normalizeArabic(tokens[i]) == 'و' && i + 1 < tokens.length && _matchNumberAt(tokens, i + 1) != null;
      if (!isJoiner) break;
      i += 1;
      continue;
    }
    switch (m.kind) {
      case _NumberKind.add:
        current += m.value;
      case _NumberKind.hundred:
        current = (current == 0 ? 1 : current) * 100;
      case _NumberKind.thousand:
        total += (current == 0 ? 1 : current) * 1000;
        current = 0;
    }
    i += m.length;
    end = i - 1;
  }
  return _NumberGroup(total + current, start, end);
}

List<_NumberGroup> _findNumberGroups(List<String> tokens) {
  final groups = <_NumberGroup>[];
  var i = 0;
  while (i < tokens.length) {
    if (_matchNumberAt(tokens, i) != null) {
      final group = _readNumberGroup(tokens, i);
      groups.add(group);
      i = group.end + 1;
    } else {
      i += 1;
    }
  }
  return groups;
}

// ---------- تحديد النوع والتصنيف ----------

TxType _detectType(List<String> norms, int currencyCount) {
  if (_hasAny(norms, _savingsWords)) return TxType.savings;
  if (_hasAny(norms, _incomeWords)) return TxType.income;
  if (_hasAny(norms, _buyWords) && (currencyCount > 0 || _hasAny(norms, _goldWords))) {
    // شراء عملة بعملة أخرى تصريف، وشراء الذهب أو غيره من الأصول ادخار
    if (_hasAny(norms, _goldWords)) return TxType.savings;
    return currencyCount >= 2 ? TxType.exchange : TxType.savings;
  }
  if (_hasAny(norms, _convertWords) && currencyCount >= 2) return TxType.exchange;
  return TxType.expense;
}

String _pickCategory(TxType type, List<String> norms) {
  if (type == TxType.income) return _hasAny(norms, _salaryWords) ? 'راتب' : 'دخل إضافي';
  if (type == TxType.exchange) return 'تصريف عملة';
  if (type == TxType.savings) return _hasAny(norms, _goldWords) ? 'ذهب' : 'ادخار عام';

  for (final entry in _expenseCategories) {
    if (_hasAny(norms, entry.value)) return entry.key;
  }
  return 'أخرى';
}

/// نتيجة تحليل جملة: النوع، والمبلغ والعملة، وما استُلم، والتصنيف، والغرض
class ParsedTransaction {
  const ParsedTransaction({
    required this.type,
    required this.amount,
    required this.currency,
    required this.toAmount,
    required this.toCurrency,
    required this.category,
    required this.note,
    required this.raw,
  });

  final TxType type;
  final double? amount;
  final String? currency;
  final double? toAmount;
  final String? toCurrency;
  final String category;
  final String note;
  final String raw;
}

/// يحلل جملة مثل "صرفت خمسة وعشرين ليرة على الغداء".
/// للادخار والتصريف: amount و currency = ما دفعته، toAmount و toCurrency = ما استلمته.
ParsedTransaction parseTransaction(String input) {
  final raw = input.trim();
  final tokens = _tokenize(raw);
  final norms = tokens.map(normalizeArabic).toList();

  final groups = _findNumberGroups(tokens);
  final nums = groups.map((g) => g.value).toList();

  final used = <int>{};
  for (final g in groups) {
    for (var i = g.start; i <= g.end; i++) {
      used.add(i);
    }
  }

  final currencies = <String>[];
  for (var i = 0; i < norms.length; i++) {
    final label = _currencyOf(norms[i]);
    if (label != null) {
      currencies.add(label);
      used.add(i);
    }
  }

  final type = _detectType(norms, currencies.length);
  final gold = _hasAny(norms, _goldWords);
  final buy = _hasAny(norms, _buyWords);

  double? amount;
  String? currency;
  double? toAmount;
  String? toCurrency;

  // التصريف يُحلَّل كالتحويل: ما دفعته أولاً وما استلمته ثانياً
  if (type == TxType.savings || type == TxType.exchange) {
    if (buy) {
      // "شريت <الشيء> بـ <السعر>": الرقم الأول هو ما اشتريته، والأخير هو ما دفعته
      if (nums.length >= 2) {
        toAmount = nums.first;
        amount = nums.last;
      } else {
        amount = nums.isEmpty ? null : nums.first;
      }
      currency = currencies.isEmpty ? null : currencies.last;
      toCurrency = gold ? 'ذهب' : (currencies.length >= 2 ? currencies.first : null);
    } else {
      // "حولت <ما دفعت> إلى <ما استلمت>"
      amount = nums.isEmpty ? null : nums[0];
      toAmount = nums.length > 1 ? nums[1] : null;
      currency = currencies.isEmpty ? null : currencies[0];
      toCurrency = currencies.length > 1 ? currencies[1] : (gold ? 'ذهب' : null);
    }
  } else {
    amount = nums.isEmpty ? null : nums.first;
    currency = currencies.isEmpty ? null : currencies.first;
  }

  final noteParts = <String>[];
  for (var i = 0; i < tokens.length; i++) {
    if (used.contains(i) || _stopWords.contains(norms[i])) continue;
    noteParts.add(tokens[i]);
  }

  return ParsedTransaction(
    type: type,
    amount: amount,
    currency: currency,
    toAmount: toAmount,
    toCurrency: toCurrency,
    category: _pickCategory(type, norms),
    note: noteParts.join(' '),
    raw: raw,
  );
}
