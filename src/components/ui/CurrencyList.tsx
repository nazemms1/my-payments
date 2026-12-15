import { APP_SETTINGS } from '../../config/app';

/** اقتراحات العملات لحقول الإدخال (مرتبطة بالمعرّف currency-options) */
export function CurrencyList() {
  return (
    <datalist id="currency-options">
      {APP_SETTINGS.currencies.map((c) => (
        <option key={c} value={c} />
      ))}
    </datalist>
  );
}
