import { cx } from '../../lib/cx';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

/** مجموعة أزرار اختيار واحد، مثل نوع العملية أو اتجاه الدين */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<SegmentOption<T>>;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx('grid gap-1.5 rounded-2xl bg-black/25 p-1.5', className)}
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
              'rounded-xl px-3 py-2 text-sm font-semibold transition-colors',
              selected ? 'bg-brand-300 text-brand-950 shadow-sm' : 'text-ink-2 hover:bg-white/5',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
