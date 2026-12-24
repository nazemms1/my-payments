import { useState } from 'react';
import { Button, ConfirmDialog, CurrencyList, Field, Segmented, Sheet, useToast } from '../../components/ui';
import { useFinance } from '../../finance/FinanceProvider';
import { createDebt, deleteDebt, updateDebt, type DebtInput } from '../../data/repository';
import { dataErrorMessage } from '../../lib/errors';
import { BASE_CURRENCY, USD } from '../../lib/finance';
import { fromInputDate, toInputDate } from '../../lib/format';
import type { Debt, DebtDirection } from '../../types';

const DIRECTIONS: ReadonlyArray<{ value: DebtDirection; label: string }> = [
  { value: 'lent', label: 'مستحق لي' },
  { value: 'borrowed', label: 'مستحق عليّ' },
];

const inputClass = 'field-input';

/** نافذة الدين: إنشاء أو تعديل. الحركة النقدية اختيارية، فإن كان الدين التزاماً فلا تتغير المحفظة */
export function DebtSheet({ editing, onClose }: { editing: Debt | null; onClose: () => void }) {
  const { uid, view, transactions } = useFinance();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const openCash = editing ? (transactions.find((t) => t.debtId === editing.id && t.debtRole === 'open') ?? null) : null;

  const [direction, setDirection] = useState<DebtDirection>(editing?.direction ?? 'lent');
  const [person, setPerson] = useState(editing?.person ?? '');
  const [amount, setAmount] = useState(editing ? String(editing.amount) : '');
  const [currency, setCurrency] = useState(editing?.currency ?? BASE_CURRENCY);
  const [due, setDue] = useState(editing?.dueDate ? toInputDate(editing.dueDate) : '');
  const [note, setNote] = useState(editing?.note ?? '');
  const [moveCash, setMoveCash] = useState(Boolean(openCash));

  const isUsd = currency.trim() === USD;

  const save = async () => {
    const value = Number(amount);
    const cur = currency.trim();
    if (!person.trim()) return toast('اكتب اسم الشخص', 'error');
    if (!(value > 0)) return toast('أدخل مبلغاً أكبر من صفر', 'error');
    if (!cur) return toast('أدخل العملة', 'error');
    const input: DebtInput = {
      direction,
      person: person.trim(),
      amount: value,
      currency: cur,
      dueDate: due ? fromInputDate(due) : null,
      note: note.trim(),
    };

    setBusy(true);
    try {
      if (editing) await updateDebt(uid, editing.id, input, moveCash, openCash);
      else await createDebt(uid, input, moveCash);
      toast('تم حفظ الدين ✓');
      onClose();
    } catch (err) {
      toast(dataErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!editing) return;
    setConfirming(false);
    setBusy(true);
    try {
      const linked = transactions.filter((t) => t.debtId === editing.id).map((t) => t.id);
      await deleteDebt(uid, editing.id, linked);
      toast('تم حذف الدين');
      onClose();
    } catch (err) {
      toast(dataErrorMessage(err), 'error');
      setBusy(false);
    }
  };

  return (
    <>
      <Sheet
        title={editing ? 'تعديل الدين' : 'دين جديد'}
        onClose={onClose}
        footer={
          <div className="flex gap-3">
            {editing ? (
              <Button variant="danger" onClick={() => setConfirming(true)} disabled={busy}>
                حذف الدين
              </Button>
            ) : null}
            <Button block onClick={save} loading={busy}>
              حفظ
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
          <CurrencyList />
          <Segmented label="اتجاه الدين" showLabel value={direction} options={DIRECTIONS} onChange={setDirection} />

          <Field label="الشخص" htmlFor="debt-person">
            <input
              id="debt-person"
              type="text"
              placeholder="مثال: أحمد"
              autoComplete="off"
              value={person}
              onChange={(event) => setPerson(event.target.value)}
              className={inputClass}
            />
          </Field>

          <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-3">
            <Field label="المبلغ" htmlFor="debt-amount">
              <input
                id="debt-amount"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                placeholder="0"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className={`${inputClass} num text-lg font-semibold`}
              />
            </Field>
            <Field label="العملة" htmlFor="debt-currency">
              <input
                id="debt-currency"
                list="currency-options"
                autoComplete="off"
                value={currency}
                onChange={(event) => setCurrency(event.target.value)}
                className={inputClass}
              />
            </Field>
          </div>

          {isUsd ? (
            <p className="-mt-2 text-xs leading-relaxed text-subtle">
              يُحفظ المبلغ بالدولار كما هو، ولا يحتاج سعر صرف. معادله بالليرة تقدير بسعر الإعدادات الحالي ({view.settings.fxRate} ل.س
              لكل دولار) ويتغير معه فقط.
            </p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="موعد السداد" htmlFor="debt-due">
              <input id="debt-due" type="date" value={due} onChange={(event) => setDue(event.target.value)} className={inputClass} />
            </Field>
            <Field label="ملاحظة" htmlFor="debt-note">
              <input
                id="debt-note"
                type="text"
                placeholder="اختيارية"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                className={inputClass}
              />
            </Field>
          </div>

          <label className="flex cursor-pointer gap-3 rounded-2xl border border-white/10 bg-black/15 p-4">
            <input
              type="checkbox"
              checked={moveCash}
              onChange={(event) => setMoveCash(event.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-brand-400"
            />
            <span className="grid gap-1">
              <span className="text-sm font-semibold">حركة نقدية في المحفظة</span>
              <span className="text-xs text-subtle">
                فعّله فقط إن استلمت المبلغ نقداً (دين عليك) أو أعطيته نقداً (دين لك) الآن. اتركه فارغاً إن كان الدين التزاماً،
                فلا يتغير رصيد المحفظة.
              </span>
            </span>
          </label>
        </form>
      </Sheet>
      {editing && confirming ? (
        <ConfirmDialog
          title="حذف الدين"
          text={`حذف الدين مع ${editing.person} وكل حركات سداده من المحفظة؟`}
          confirmLabel="حذف"
          cancelLabel="تراجع"
          onConfirm={() => void remove()}
          onCancel={() => setConfirming(false)}
        />
      ) : null}
    </>
  );
}
