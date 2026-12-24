import { cx } from '../../lib/cx';

/** مفتاح تشغيل وإيقاف */
export function Switch({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative h-8 w-13 shrink-0 rounded-full border transition-colors disabled:opacity-50',
        checked ? 'border-transparent bg-brand-500' : 'border-line bg-raised',
      )}
    >
      <span
        className={cx(
          'absolute top-1/2 size-6 -translate-y-1/2 rounded-full transition-[inset-inline-start,background-color]',
          checked ? 'start-[1.45rem] bg-white' : 'start-[3px] bg-muted',
        )}
      />
    </button>
  );
}
