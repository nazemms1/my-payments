import { useState } from 'react';
import { Button, Field, Money, Sheet, useToast } from '../../components/ui';
import { useFinance } from '../../finance/FinanceProvider';
import { createTransactions } from '../../data/repository';
import { dataErrorMessage } from '../../lib/errors';
import { adjustmentFor, formatMoney } from '../../lib/finance';
import { fromInputDate, toInputDate } from '../../lib/format';
import type { TransactionInput } from '../../lib/transactionForm';
import type { Pocket } from '../../types';

interface AdjustBalanceSheetProps {
  currency: string;
  /** رصيد المحفظة المسجَّل في التطبيق الآن بهذه العملة */
  recordedCash: number;
  /** رصيد المدخرات المسجَّل في التطبيق الآن بهذه العملة */
  recordedSavings: number;
  onClose: () => void;
}

const round = (value: number): number => Math.round(value * 100) / 100;

/** مبلغ يدخله المستخدم: صفر أو أكثر، وإلا null */
function parseAmount(text: string): number | null {
  if (text.trim() === '') return null;
  const value = Number(text);
  return Number.isFinite(value) && value >= 0 ? value : null;
}

function hintFor(diff: ReturnType<typeof adjustmentFor>, actual: number | null, currency: string): string {
  if (actual === null) return 'أدخل مبلغاً صحيحاً (صفر أو أكثر)';
  if (!diff) return 'مطابق للمسجَّل، لا فرق';
  return `${diff.direction === 'deposit' ? 'زيادة' : 'نقص'} ${formatMoney(diff.amount)} ${currency} ستُسجَّل تسوية`;
}

/**
 * ضبط الرصيد: تُدخل ما تملكه فعلاً في المحفظة وفي المدخرات، فيُسجَّل الفرق في كل مكان تسوية.
 * التسوية لا تُحسب دخلاً ولا مصروفاً، وتسوية أحدهما لا تمسّ الآخر. مفيد لمال لم تُسجّله، مثل مبلغ في البيت.
 */
export function AdjustBalanceSheet({ currency, recordedCash, recordedSavings, onClose }: AdjustBalanceSheetProps) {
  const { uid } = useFinance();
  const toast = useToast();
  const [cashText, setCashText] = useState(String(round(recordedCash)));
  const [savingsText, setSavingsText] = useState(String(round(recordedSavings)));
  const [date, setDate] = useState(toInputDate(new Date()));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const cashActual = parseAmount(cashText);
  const savingsActual = parseAmount(savingsText);
  const valid = cashActual !== null && savingsActual !== null;
  const cashDiff = cashActual !== null ? adjustmentFor(recordedCash, cashActual) : null;
  const savingsDiff = savingsActual !== null ? adjustmentFor(recordedSavings, savingsActual) : null;
  const changed = cashDiff !== null || savingsDiff !== null;

  const save = async () => {
    if (!valid) return toast('أدخل ما تملكه فعلاً في المحفظة وفي المدخرات', 'error');
    if (!date) return toast('اختر التاريخ', 'error');
    if (!changed) return toast('الرصيدان مطابقان، لا تسوية مطلوبة');

    const inputs: TransactionInput[] = [];
    const addLine = (pocket: Pocket, diff: ReturnType<typeof adjustmentFor>, defaultNote: string) => {
      if (!diff) return;
      inputs.push({
        type: 'adjustment',
        amount: diff.amount,
        currency,
        rate: null,
        toAmount: null,
        toCurrency: null,
        category: 'تسوية الرصيد',
        note: note.trim() || defaultNote,
        date: fromInputDate(date),
        pocket,
        direction: diff.direction,
        item: null,
      });
    };
    addLine('cash', cashDiff, 'تسوية حسب ما أملكه فعلاً في المحفظة');
    addLine('savings', savingsDiff, 'تسوية حسب ما أملكه فعلاً في المدخرات');

    setBusy(true);
    try {
      // تُحفظ التسويات دفعة واحدة، فإما تُحفظ كلها أو لا شيء
      await createTransactions(uid, inputs);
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
        <Button block onClick={save} disabled={busy || !valid || !changed}>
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
            المسجَّل في المحفظة: <Money value={recordedCash} currency={currency} className="text-ink-2" />
          </p>
          <p className="mt-1">
            المسجَّل في المدخرات: <Money value={recordedSavings} currency={currency} className="text-savings" />
          </p>
          <p className="mt-3 text-xs leading-relaxed">
            أدخل ما تملكه فعلاً في كل منهما، حتى لو كان مالاً في البيت لم تسجّله. الفرق يُسجَّل تسوية، ولا يُحسب دخلاً ولا مصروفاً،
            ولا يمسّ الجهة الأخرى.
          </p>
        </div>

        <Field label={`في المحفظة الآن (${currency})`} htmlFor="adj-cash" hint={hintFor(cashDiff, cashActual, currency)}>
          <input
            id="adj-cash"
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            value={cashText}
            onChange={(event) => setCashText(event.target.value)}
            className="field-input num h-14 text-2xl font-bold"
          />
        </Field>

        <Field label={`في المدخرات الآن (${currency})`} htmlFor="adj-savings" hint={hintFor(savingsDiff, savingsActual, currency)}>
          <input
            id="adj-savings"
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            value={savingsText}
            onChange={(event) => setSavingsText(event.target.value)}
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
