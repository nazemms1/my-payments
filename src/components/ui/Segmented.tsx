import { cx } from '../../lib/cx';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

/** مجموعة أزرار اختيار واحد، مثل نوع العملية أو اتجاه الدين. showLabel يعرض التسمية فوقها كبقية الحقول */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  showLabel = false,
  className,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<SegmentOption<T>>;
  onChange: (value: T) => void;
  showLabel?: boolean;
  className?: string;
}) {
  return (
    <div className={cx('grid gap-1.5', className)}>
      {showLabel ? (
        <span className="px-0.5 text-[0.82rem] font-semibold text-ink-2" aria-hidden="true">
          {label}
        </span>
      ) : null}
      <div
        role="radiogroup"
        aria-label={label}
        className="grid rounded-2xl border border-line-soft bg-well p-1"
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.value)}
              className={cx(
                'min-h-10 rounded-xl px-1.5 py-2 text-[0.82rem] leading-snug transition-colors',
                selected ? 'bg-brand-300 font-bold text-brand-950' : 'font-medium text-ink-2 hover:bg-white/5',
              )}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
