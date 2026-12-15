import { Segmented, invalidClass } from '../../components/ui';
import { cx } from '../../lib/cx';
import { BASE_CURRENCY, USD } from '../../lib/finance';

/** خيار "أخرى" لا يُحفظ كعملة، وإنما يفتح حقلاً نصياً لاسم العملة */
const OTHER = '__other__';

const OPTIONS = [
  { value: BASE_CURRENCY, label: 'ليرة سورية' },
  { value: USD, label: 'دولار' },
  { value: OTHER, label: 'أخرى' },
];

/** الخيار المعروض للعملة الحالية: الليرة أو الدولار، وغيرهما يُعرض تحت "أخرى" */
export function currencyOption(currency: string): string {
  return currency === BASE_CURRENCY || currency === USD ? currency : OTHER;
}

interface CurrencyPickerProps {
  /** معرّف الحقل النصي لعملة "أخرى"، ويُستخدم للتركيز عند الخطأ */
  id: string;
  label: string;
  value: string;
  onChange: (currency: string) => void;
  error?: string | null;
}

/**
 * اختيار العملة بنقرة واحدة للّيرة والدولار، بدلاً من كتابتها. الكتابة الحرة متاحة عبر "أخرى" فقط،
 * لأن العملة التي تُكتب بشكل مختلف تُستبعد من الإجماليات بصمت.
 */
export function CurrencyPicker({ id, label, value, onChange, error }: CurrencyPickerProps) {
  const selected = currencyOption(value);

  return (
    <div className="grid min-w-0 gap-2">
      <span className="text-sm font-medium text-ink-2">{label}</span>
      <Segmented
        label={label}
        value={selected}
        options={OPTIONS}
        onChange={(next) => onChange(next === OTHER ? '' : next)}
      />
      {selected === OTHER ? (
        <input
          id={id}
          list="currency-options"
          autoComplete="off"
          placeholder="اكتب اسم العملة"
          aria-label={`${label}: عملة أخرى`}
          aria-invalid={Boolean(error)}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={cx('field-input', invalidClass(error))}
        />
      ) : null}
      {error ? (
        <p role="alert" className="text-xs font-medium text-rose-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}
