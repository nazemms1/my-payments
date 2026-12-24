// شرائح حلقة التصنيفات: ثمانية على الأكثر، ومجموعها يبقى كل مصاريف العملة
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { chartCategories } from '../src/lib/chartCategories';
import type { CategoryTotal } from '../src/lib/finance';

const categories = (count: number): CategoryTotal[] =>
  Array.from({ length: count }, (_, i) => ({ name: `تصنيف ${i + 1}`, amount: (count - i) * 10, pct: 5 }));

test('حتى ثمانية تصنيفات تظهر كلها كما هي', () => {
  assert.deepEqual(chartCategories(categories(8)), categories(8));
  assert.deepEqual(chartCategories([]), []);
});

test('ما زاد على ثمانية يُجمع في شريحة أخيرة واحدة، فلا ينقص الإجمالي', () => {
  const all = categories(11);
  const slices = chartCategories(all);

  assert.equal(slices.length, 9);
  assert.deepEqual(slices.slice(0, 8), all.slice(0, 8));
  assert.deepEqual(slices[8], { name: 'باقي التصنيفات', amount: 60, pct: 15 });
  const sum = (list: CategoryTotal[]) => list.reduce((total, c) => total + c.amount, 0);
  assert.equal(sum(slices), sum(all));
});
