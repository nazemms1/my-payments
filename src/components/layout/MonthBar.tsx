import { useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarCheck2, ChevronDown } from 'lucide-react';
import { useFinance } from '../../finance/FinanceProvider';
import { cx } from '../../lib/cx';
import { monthKeyOf } from '../../lib/finance';
import { monthNameOf } from '../../lib/format';
import { Sheet } from '../ui';

/** شريط الشهر: سهمان للتنقل، والضغط على الاسم يفتح أشهر السنة، وزر يعيد إلى الشهر الحالي */
export function MonthBar() {
  const { month, setMonth, stepMonth } = useFinance();
  const [picking, setPicking] = useState(false);
  const currentKey = monthKeyOf(new Date());
  const isCurrent = month === currentKey;
  const [year, number] = month.split('-').map(Number);

  return (
    <>
      <div className="card flex items-center gap-1.5 p-1.5 lg:w-[26rem]">
        {/* في الواجهة العربية (RTL) الشهر السابق يقع على اليمين */}
        <button type="button" className="square-btn" aria-label="الشهر السابق" title="الشهر السابق" onClick={() => stepMonth(-1)}>
          <ArrowRight size={22} aria-hidden="true" />
        </button>

        <button
          type="button"
          aria-haspopup="dialog"
          onClick={() => setPicking(true)}
          className="min-w-0 flex-1 rounded-2xl py-0.5 text-center transition-colors hover:bg-white/5"
        >
          <span key={month} className="anim-label block" aria-live="polite">
            <span className="flex items-center justify-center gap-1.5 leading-snug">
              <span className="truncate text-[1.06rem] font-bold">{monthNameOf(number)}</span>
              <span className="text-[0.94rem] font-semibold text-muted">{year}</span>
              <ChevronDown size={18} className="shrink-0 text-muted" aria-hidden="true" />
            </span>
            <span className={cx('block text-xs leading-snug', isCurrent ? 'font-semibold text-brand-300' : 'text-subtle')}>
              {isCurrent ? 'الشهر الحالي' : 'اضغط لاختيار شهر آخر'}
            </span>
          </span>
        </button>

        {isCurrent ? null : (
          <button
            type="button"
            className="square-btn !bg-brand-300/16 !text-brand-200"
            aria-label="العودة إلى الشهر الحالي"
            title="العودة إلى الشهر الحالي"
            onClick={() => setMonth(currentKey)}
          >
            <CalendarCheck2 size={21} aria-hidden="true" />
          </button>
        )}

        <button type="button" className="square-btn" aria-label="الشهر التالي" title="الشهر التالي" onClick={() => stepMonth(1)}>
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
      </div>

      {picking ? (
        <MonthPicker
          selected={month}
          current={currentKey}
          onClose={() => setPicking(false)}
          onPick={(key) => {
            setMonth(key);
            setPicking(false);
          }}
        />
      ) : null}
    </>
  );
}

/** أشهر السنة في شبكة واحدة، والمختار والحالي مميّزان */
function MonthPicker({
  selected,
  current,
  onPick,
  onClose,
}: {
  selected: string;
  current: string;
  onPick: (key: string) => void;
  onClose: () => void;
}) {
  const [year, setYear] = useState(() => Number(selected.slice(0, 4)));

  return (
    <Sheet title="اختر الشهر" onClose={onClose}>
      <div className="flex items-center gap-3">
        <button type="button" className="square-btn" aria-label="السنة السابقة" title="السنة السابقة" onClick={() => setYear(year - 1)}>
          <ArrowRight size={22} aria-hidden="true" />
        </button>
        <p className="flex-1 text-center text-[1.38rem] font-bold" aria-live="polite">
          {year}
        </p>
        <button type="button" className="square-btn" aria-label="السنة التالية" title="السنة التالية" onClick={() => setYear(year + 1)}>
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2.5">
        {Array.from({ length: 12 }, (_, index) => {
          const key = monthKeyOf(new Date(year, index, 1));
          const isSelected = key === selected;
          const isCurrent = key === current;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={isSelected}
              aria-current={isCurrent ? 'date' : undefined}
              onClick={() => onPick(key)}
              className={cx(
                'press h-[50px] rounded-2xl border-[1.5px] px-1 text-[0.9rem]',
                isSelected
                  ? 'border-transparent bg-brand-300 font-bold text-brand-950'
                  : 'bg-raised font-semibold text-ink hover:bg-[#223630]',
                !isSelected && (isCurrent ? 'border-brand-300/70' : 'border-transparent'),
              )}
            >
              {monthNameOf(index + 1)}
            </button>
          );
        })}
      </div>
    </Sheet>
  );
}
