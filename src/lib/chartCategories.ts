import type { CategoryTotal } from './finance';

const MAX_SLICES = 8;

/** شرائح حلقة التصنيفات: أكبر ثمانية، وما زاد عليها في شريحة واحدة كي يبقى مجموع الحلقة كل المصاريف */
export function chartCategories(categories: readonly CategoryTotal[]): CategoryTotal[] {
  const top = categories.slice(0, MAX_SLICES);
  const rest = categories.slice(MAX_SLICES);
  if (rest.length === 0) return top;
  return [
    ...top,
    {
      name: 'باقي التصنيفات',
      amount: rest.reduce((sum, c) => sum + c.amount, 0),
      pct: rest.reduce((sum, c) => sum + c.pct, 0),
    },
  ];
}
