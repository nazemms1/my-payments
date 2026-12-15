import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useFinance } from '../../finance/FinanceProvider';
import { monthLabel } from '../../lib/format';
import { IconButton } from '../ui';

/** شريط الشهر: يتنقل بين الأشهر، ويعرض في طرفه إجراءات الصفحة في كبسولة زجاجية مطابقة */
export function MonthBar({ trailing }: { trailing?: ReactNode }) {
  const { month, stepMonth } = useFinance();
  return (
    <div className="mb-5 flex items-center justify-between gap-3">
      <div className="glass flex items-center gap-1 rounded-full px-1.5 py-1">
        {/* في الواجهة العربية (RTL) الشهر السابق يقع على اليمين */}
        <IconButton label="الشهر السابق" onClick={() => stepMonth(-1)}>
          <ChevronRight size={18} />
        </IconButton>
        <span className="min-w-36 text-center text-sm font-semibold" aria-live="polite">
          {monthLabel(month)}
        </span>
        <IconButton label="الشهر التالي" onClick={() => stepMonth(1)}>
          <ChevronLeft size={18} />
        </IconButton>
      </div>
      {trailing ? <div className="glass flex items-center gap-1 rounded-full px-1.5 py-1">{trailing}</div> : null}
    </div>
  );
}
