import { useState } from 'react';
import { Button, Field, Money, Segmented, Sheet, useToast } from '../../components/ui';
import { useFinance } from '../../finance/FinanceProvider';
import { recordPayment } from '../../data/repository';
import { dataErrorMessage } from '../../lib/errors';
import { BASE_CURRENCY, USD, walletBalance } from '../../lib/finance';
import { fromInputDate, toInputDate } from '../../lib/format';
import type { DebtView } from '../../lib/view';
import type { Pocket } from '../../types';

const POCKET_OPTIONS: ReadonlyArray<{ value: Pocket; label: string }> = [
  { value: 'cash', label: 'من المحفظة' },
  { value: 'savings', label: 'من المدخرات' },
];

const inputClass = 'field-input';

/** تسجيل سداد على دين. الدين والسداد بعملته الأصلية، والمعادل بالليرة تقدير بسعر الإعدادات الحالي فقط */
export function SettleSheet({ debt, onClose }: { debt: DebtView; onClose: () => void }) {
  const { uid, view, transactions } = useFinance();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const isUsd = debt.currency === USD;
  // المعادل بالليرة تقدير فقط بسعر الإعدادات الحالي، ولا يُحفظ مع السداد
  const estimate = isUsd ? view.settings.fxRate : null;
  const remaining = Math.round(debt.remaining * 100) / 100;

  const [amount, setAmount] = useState(String(remaining));
  const [date, setDate] = useState(toInputDate(new Date()));

  const value = Number(amount);
  const baseValue = estimate !== null && value > 0 ? value * estimate : null;
  const lent = debt.direction === 'lent';

  // السداد لدين عليك يمكن أن يُدفع من المدخرات بعملتها، والمتاح منها يُعرض للمستخدم
  const [pocket, setPocket] = useState<Pocket>('cash');
  const availableInSavings = view.holdings[debt.currency] ?? 0;
  const overSavings = pocket === 'savings' && value > availableInSavings + 0.005;
  // السداد من المحفظة يخرج من رصيد عملة الدين نفسها، مثلاً من محفظة الدولار لدين بالدولار
  const availableInCash = walletBalance(transactions, debt.currency);
  const overCash = pocket === 'cash' && value > availableInCash + 0.005;

  const save = async () => {
    if (!(value > 0)) return toast('أدخل مبلغاً أكبر من صفر', 'error');
    if (value > debt.remaining + 0.005) return toast('المبلغ أكبر من المتبقي', 'error');
    if (!date) return toast('اختر تاريخ السداد', 'error');

    setBusy(true);
    try {
      await recordPayment(uid, { debt, amount: value, date: fromInputDate(date), pocket: lent ? 'cash' : pocket });
      const fullyPaid = value >= debt.remaining - 0.005;
      toast(fullyPaid ? 'تم سداد الدين بالكامل ✓' : 'تم تسجيل السداد ✓');
      onClose();
    } catch (err) {
      toast(dataErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open
      title="تسجيل سداد"
      onClose={onClose}
      footer={
        <div className="flex gap-3">
          <Button variant="ghost" onClick={() => setAmount(String(remaining))} disabled={busy}>
            سداد كامل
          </Button>
          <Button block onClick={save} disabled={busy}>
            تسجيل السداد
          </Button>
        </div>
      }
    >
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="rounded-2xl border border-white/10 bg-black/15 p-4">
          <p className="text-base font-bold">{debt.person}</p>
          <p className="mt-1 text-sm text-subtle">
            {lent ? 'مستحق لك' : 'مستحق عليك'} · المتبقي <Money value={remaining} currency={debt.currency} className="text-ink-2" />
          </p>
          {debt.remainingBase > 0 && isUsd ? (
            <p className="mt-1 text-xs text-subtle">
              ≈ <Money value={debt.remainingBase} currency={BASE_CURRENCY} /> تقديراً بسعر {estimate}
            </p>
          ) : null}
        </div>

        <Field label="المبلغ المسدد" htmlFor="settle-amount" hint={baseValue !== null ? <span>يساوي <Money value={baseValue} currency={BASE_CURRENCY} /></span> : undefined}>
          <div className="relative">
            <input
              id="settle-amount"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              placeholder="0"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className={`${inputClass} num text-lg font-semibold ps-16`}
            />
            <span className="pointer-events-none absolute inset-y-0 start-3 flex items-center text-sm text-muted">
              {debt.currency}
            </span>
          </div>
        </Field>

        {lent ? null : (
          <div className="grid gap-2">
            <Segmented label="مصدر مبلغ السداد" value={pocket} options={POCKET_OPTIONS} onChange={setPocket} />
            {pocket === 'savings' ? (
              <p className={overSavings ? 'text-xs font-medium text-rose-300' : 'text-xs text-subtle'}>
                المتاح في المدخرات: <Money value={availableInSavings} currency={debt.currency} className="text-ink-2" />
                {overSavings ? ' · المبلغ أكبر من المتاح' : ''}
              </p>
            ) : (
              <p className={overCash ? 'text-xs font-medium text-rose-300' : 'text-xs text-subtle'}>
                المتاح في المحفظة: <Money value={availableInCash} currency={debt.currency} className="text-ink-2" />
                {overCash ? ' · المبلغ أكبر من المتاح' : ''}
              </p>
            )}
          </div>
        )}

        <Field label="تاريخ السداد" htmlFor="settle-date">
          <input id="settle-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} className={inputClass} />
        </Field>
      </form>
    </Sheet>
  );
}
