// أسماء الأشهر والأيام: يجب أن تطابق تطبيق الموبايل حرفياً، فلا تعتمد على لغة المتصفح
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { axisMonth, dayLabel, fullDayLabel, monthLabel, monthNameOf, shortDate, moneyWidthEm } from '../src/lib/format';

test('أسماء الأشهر الاثني عشر بالتسمية الشامية', () => {
  assert.deepEqual(
    Array.from({ length: 12 }, (_, i) => monthNameOf(i + 1)),
    [
      'كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران',
      'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول',
    ],
  );
});

test('عنوان الشهر: الاسم ثم السنة بأرقام لاتينية', () => {
  assert.equal(monthLabel('2026-12'), 'كانون الأول 2026');
  assert.equal(monthLabel('2027-01'), 'كانون الثاني 2027');
});

test('تاريخ اليوم كاملاً في الترويسة', () => {
  assert.equal(fullDayLabel(new Date(2026, 11, 23)), 'الأربعاء 23 كانون الأول');
  // الأحد أول أيام getDay في JavaScript، فيُختبر وحده
  assert.equal(fullDayLabel(new Date(2026, 11, 20)), 'الأحد 20 كانون الأول');
});

test('عنوان مجموعة العمليات: اليوم ثم أمس ثم التاريخ كاملاً', () => {
  const today = new Date(2026, 11, 23, 1, 30);
  assert.equal(dayLabel(new Date(2026, 11, 23, 23), today), 'اليوم');
  assert.equal(dayLabel(new Date(2026, 11, 22, 23), today), 'أمس');
  assert.equal(dayLabel(new Date(2026, 11, 21, 8), today), 'الإثنين 21 كانون الأول');
});

test('التاريخ القصير: اليوم واسم الشهر', () => {
  assert.equal(shortDate(new Date(2026, 11, 5)), '5 كانون الأول');
});

test('تسمية المحور في الرسوم: رقم الشهر والسنة المختصرة', () => {
  assert.equal(axisMonth('2026-12'), '12/26');
  assert.equal(axisMonth('2027-01'), '1/27');
});

test('العرض التقديري للمبلغ يكبر مع الخانات والعملة والإشارة، فيصغر الخط بقدرها', () => {
  const short = moneyWidthEm(5);
  assert.ok(short > 0.5 && short < 1.2, `${short}`);
  assert.ok(moneyWidthEm(1234567) > moneyWidthEm(1234));
  assert.ok(moneyWidthEm(1234, 'ليرة سورية') > moneyWidthEm(1234, 'دولار'));
  assert.ok(moneyWidthEm(1234, 'دولار') > moneyWidthEm(1234));
  assert.ok(moneyWidthEm(-1234) > moneyWidthEm(1234));
  assert.ok(moneyWidthEm(1234, '', true) > moneyWidthEm(1234), 'علامة + تأخذ مكاناً');
});