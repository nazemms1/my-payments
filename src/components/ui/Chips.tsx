import { cx } from '../../lib/cx';

export interface ChipOption<T> {
  value: T;
  label: string;
  count?: number;
}

/** شرائح اختيار: صف يُمرَّر أفقياً على الجوال ويلتف على الحاسوب، ومع wrap يلتف دائماً */
export function Chips<T extends string | null>({
  label,
  options,
  value,
  onChange,
  wrap = false,
  className,
}: {
  label: string;
  options: ReadonlyArray<ChipOption<T>>;
  value: T;
  onChange: (value: T) => void;
  wrap?: boolean;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cx('gap-2', wrap ? 'flex flex-wrap' : 'scroll-x -my-1 py-1 lg:flex-wrap', className)}>
      {options.map((option) => (
        <button
          key={option.value ?? ''}
          type="button"
          className="chip"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count === undefined ? null : <span className="chip-count">{option.count}</span>}
        </button>
      ))}
    </div>
  );
}
