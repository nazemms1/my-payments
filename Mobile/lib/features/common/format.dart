// تنسيقات العرض: أسماء الأشهر والأيام بالعربية، وتواريخ الحقول YYYY-MM-DD. ترجمة لـ src/lib/format.ts
import '../../domain/finance.dart';

const List<String> _monthNames = [
  'كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران',
  'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول',
];

const List<String> _weekdayNames = ['الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'];

/// "2026-12" ← "كانون الأول 2026"
String monthLabel(String key) {
  final parts = key.split('-');
  final year = int.parse(parts[0]);
  final month = int.parse(parts[1]);
  return '${_monthNames[month - 1]} $year';
}

/// اسم الشهر المختصر مع سنته، مثل «كانون الأول 2026» للشريط الزمني
String shortMonthLabel(String key) => monthLabel(key);

/// عنوان مجموعة العمليات اليومية: اليوم، أمس، أو التاريخ كاملاً
String dayLabel(DateTime date, [DateTime? today]) {
  final now = today ?? DateTime.now();
  // نقارن بالتاريخ دون ساعات، بالتوقيت العالمي لتفادي أثر تغيّر الساعة صيفاً وشتاءً
  final diff = DateTime.utc(now.year, now.month, now.day).difference(DateTime.utc(date.year, date.month, date.day)).inDays;
  if (diff == 0) return 'اليوم';
  if (diff == 1) return 'أمس';
  return '${_weekdayNames[date.weekday - 1]} ${date.day} ${_monthNames[date.month - 1]}';
}

/// تاريخ قصير، مثل «15 كانون الأول»
String shortDate(DateTime date) => '${date.day} ${_monthNames[date.month - 1]}';

/// تاريخ بصيغة حقل الإدخال YYYY-MM-DD حسب التوقيت المحلي
String toInputDate(DateTime date) {
  final m = date.month.toString().padLeft(2, '0');
  final d = date.day.toString().padLeft(2, '0');
  return '${date.year}-$m-$d';
}

/// أول يوم في شهر مفتاحه YYYY-MM، عند منتصف النهار لتفادي انزياح المنطقة الزمنية
DateTime firstDayOf(String key) {
  final parts = key.split('-');
  return DateTime(int.parse(parts[0]), int.parse(parts[1]), 1, 12);
}

/// تاريخ افتراضي للعمليات الجديدة: اليوم إن كان الشهر المعروض هو الحالي، وإلا أول الشهر المعروض
DateTime defaultDateFor(String month, [DateTime? today]) {
  final now = today ?? DateTime.now();
  return monthKeyOf(now) == month ? DateTime(now.year, now.month, now.day, 12) : firstDayOf(month);
}
