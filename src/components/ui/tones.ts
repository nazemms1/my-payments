import type { ItemState } from '../../lib/finance';
import type { Tone } from './ProgressBar';

/** لون الشريط حسب نسبة الاستهلاك: أخضر، ثم تحذير، ثم خطر، ثم تجاوز */
export function toneForPct(pct: number | null): Tone {
  if (pct === null) return 'neutral';
  if (pct >= 100) return 'over';
  if (pct >= 90) return 'danger';
  if (pct >= 75) return 'warn';
  return 'ok';
}

/** لون بند الخطة حسب حالته المحسوبة في المنطق المالي */
export function toneForState(state: ItemState): Tone {
  switch (state) {
    case 'over':
      return 'over';
    case 'danger':
      return 'danger';
    case 'warn':
      return 'warn';
    case 'ok':
      return 'ok';
    default:
      return 'neutral';
  }
}
