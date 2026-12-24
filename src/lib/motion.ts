// العدّ المتصاعد لأرقام البطاقات الرئيسية. حساب نقي، والحركة نفسها في components/ui/CountUp.tsx

export const COUNT_UP_MS = 800;

/** القيمة المعروضة عند نسبة من المدة (0..1): أعداد صحيحة أثناء العدّ، والقيمة بحذافيرها في نهايته */
export function countUpValue(from: number, to: number, progress: number): number {
  if (progress >= 1) return to;
  const eased = 1 - (1 - Math.max(0, progress)) ** 3;
  return Math.round(from + (to - from) * eased);
}
