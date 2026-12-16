import { useState } from 'react';
import { Button, Field, Money, Sheet, useToast } from '../../components/ui';
import { useFinance } from '../../finance/FinanceProvider';
import { createTransaction } from '../../data/repository';
import { dataErrorMessage } from '../../lib/errors';
import { adjustmentFor, formatMoney } from '../../lib/finance';
import { fromInputDate, toInputDate } from '../../lib/format';

interface AdjustBalanceSheetProps {
  currency: string;
  /** رصيد المحفظة المسجَّل في التطبيق الآن بهذه العملة */
  recorded: number;
  onClose: () => void;
}

/**
 * تعديل الرصيد: تُدخل ما تملكه فعلاً بعملة بعينها، فيُسجَّل الفرق تسوية تطابق المحفظة الواقع.
 * مفيد لمال لم تُسجّله، مثل مبلغ في البيت.
 */
export function AdjustBalanceSheet({ currency, recorded, onClose }: AdjustBalanceSheetProps) {
  const { uid } = useFinance();
  const toast = useToast();
  const [actual, setActual] = useState(String(Math.round(recorded * 100) / 100));
  const [date, setDate] = useState(toInputDate(new Date()));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const actualValue = actual.trim() === '' ? NaN : Number(actual);
  const valid = Number.isFinite(actualValue) && actualValue >= 0;
  const diff = valid ? adjustmentFor(recorded, actualValue) : null;
  const diffText = !valid
    ? 'أدخل مبلغاً صحيحاً'
    : diff
      ? `${diff.direction === 'deposit' ? 'زيادة' : 'نقص'} ${formatMoney(diff.amount)} ${currency} ستُسجَّل تسوية`
      : 'مطابق للمسجَّل، لا فرق';

  const save = async () => {
    if (!valid) return toast('أدخل المبلغ الذي تملكه فعلاً', 'error');
    if (!date) return toast('اختر التاريخ', 'error');
    if (!diff) return toast('الرصيد مطابق، لا تسوية مطلوبة');

    setBusy(true);
    try {
      await createTransaction(uid, {
        type: 'adjustment',
        amount: diff.amount,
        currency,
        rate: null,
        toAmount: null,
        toCurrency: null,
        category: 'تسوية الرصيد',
        note: note.trim() || 'تسوية حسب الرصيد الفعلي',
        date: fromInputDate(date),
        pocket: 'cash',
        direction: diff.direction,
        item: null,
      });
      toast('تمت تسوية الرصيد ✓');
      onClose();
    } catch (err) {
      toast(dataErrorMessage(err), 'error');
      setBusy(false);
    }
  };

  return (
    <Sheet
      open
      title={`تعديل رصيد ${currency}`}
      onClose={onClose}
      footer={
        <Button block onClick={save} disabled={busy || !diff}>
          {busy ? 'جارٍ الحفظ…' : 'حفظ التسوية'}
        </Button>
      }
    >
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="rounded-2xl border border-white/10 bg-black/15 p-4 text-sm text-subtle">
          <p>
            المسجَّل في المحفظة الآن: <Money value={recorded} currency={currency} className="text-ink-2" />
          </p>
          <p className="mt-2 text-xs leading-relaxed">
            أدخل ما تملكه فعلاً، حتى لو كان مالاً في البيت لم تسجّله. الفرق يُسجَّل تسوية، ولا يُحسب دخلاً ولا مصروفاً.
          </p>
        </div>

        <Field label={`ما تملكه فعلاً الآن (${currency})`} htmlFor="adj-actual" hint={diffText}>
          <input
            id="adj-actual"
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            value={actual}
            onChange={(event) => setActual(event.target.value)}
            className="field-input num h-14 text-2xl font-bold"
          />
        </Field>

        <Field label="تاريخ التسوية" htmlFor="adj-date">
          <input id="adj-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} className="field-input" />
        </Field>

        <Field label="ملاحظة (اختياري)" htmlFor="adj-note">
          <input
            id="adj-note"
            type="text"
            placeholder="مثال: مبلغ محفوظ في البيت"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="field-input"
          />
        </Field>
      </form>
    </Sheet>
  );
}
