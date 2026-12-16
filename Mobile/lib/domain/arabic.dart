// توحيد النص العربي والأرقام، مطابق لـ normalizeArabic و toWesternDigits في نسخة الويب.

/// يحوّل الأرقام العربية والفارسية (٠-٩ و۰-۹) إلى أرقام لاتينية
String toWesternDigits(String text) {
  final buffer = StringBuffer();
  for (final rune in text.runes) {
    final arabic = rune - 0x0660;
    final persian = rune - 0x06F0;
    if (arabic >= 0 && arabic <= 9) {
      buffer.write(arabic);
    } else if (persian >= 0 && persian <= 9) {
      buffer.write(persian);
    } else {
      buffer.writeCharCode(rune);
    }
  }
  return buffer.toString();
}

final RegExp _diacritics = RegExp('[ً-ٰـ]');
final RegExp _alefForms = RegExp('[إأآٱ]');

/// توحيد الكلمة للمقارنة: إزالة التشكيل والتطويل، وتوحيد أشكال الألف والياء والتاء المربوطة
String normalizeArabic(String word) {
  return toWesternDigits(word)
      .replaceAll(_diacritics, '')
      .replaceAll(_alefForms, 'ا')
      .replaceAll('ى', 'ي')
      .replaceAll('ئ', 'ي')
      .replaceAll('ؤ', 'و')
      .replaceAll('ة', 'ه')
      .toLowerCase()
      .trim();
}
