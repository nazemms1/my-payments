// العدّ المتصاعد لأرقام البطاقات الرئيسية، كما في تطبيق الموبايل
import assert from 'node:assert/strict';
import { test } from 'vitest';
import { countUpValue } from '../src/lib/motion';

test('العدّ يبدأ من القيمة السابقة وينتهي بالقيمة بحذافيرها', () => {
  assert.equal(countUpValue(0, 1234.56, 0), 0);
  assert.equal(countUpValue(500, 1234.56, 0), 500);
  assert.equal(countUpValue(0, 1234.56, 1), 1234.56);
  assert.equal(countUpValue(0, 1234.56, 1.7), 1234.56, 'إطار متأخر لا يتجاوز القيمة');
});

test('أثناء العدّ تظهر أعداد صحيحة فقط، وتقترب من القيمة ولا تتراجع', () => {
  let previous = 0;
  for (let progress = 0.1; progress < 1; progress += 0.1) {
    const value = countUpValue(0, 987654.32, progress);
    assert.ok(Number.isInteger(value), `${value} عدد صحيح`);
    assert.ok(value > previous && value < 987654.32);
    previous = value;
  }
});

test('الرصيد السالب يُعدّ نزولاً', () => {
  const middle = countUpValue(0, -1000, 0.5);
  assert.ok(middle < 0 && middle > -1000);
  assert.equal(countUpValue(0, -1000, 1), -1000);
});
