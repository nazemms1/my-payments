import { useState } from 'react';
import { Button, ConfirmDialog, CurrencyList, Field, Money, Sheet, useToast } from '../../components/ui';
import { useFinance } from '../../finance/FinanceProvider';
import { deleteTransaction, saveSalary } from '../../data/repository';
import { dataErrorMessage } from '../../lib/errors';
import { BASE_CURRENCY, monthKeyOf } from '../../lib/finance';
import { defaultDateFor, fromInputDate, monthLabel, toInputDate } from '../../lib/format';
import type { Transaction } from '../../types';

const inputClass = 'field-input';

/**
 * تسجيل راتب الشهر: الراتب بالدولار، وسعر القبض الفعلي الذي تستلمه به في كل مرة.
 * سعر الإعدادات تقديري فقط، ولا يُعتمد إلا إن لم تسجّل الراتب بعد.
 */
export function SalarySheet({ editing, onClose }: { editing: Transaction | null; onClose: () => void }) {
  const { uid, view, transactions, month, setMonth } = useFinance();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  // آخر سعر قبض فعلي سُجّل، ليكون الاقتراح الأولي أقرب للواقع من سعر الموقع
  const lastRate = transactions.find((t) => t.isSalary && t.rate && t.id !== editing?.id)?.rate ?? null;

  const [usd, setUsd] = useState(() => {
    const value = editing?.salaryUsd ?? (view.settings.salaryUsd || null);
    return value ? String(value) : '';
  });
  const [rate, setRate] = useState(() => String(editing?.rate ?? lastRate ?? view.settings.fxRate));
  const [date, setDate] = useState(() => toInputDate(editing ? editing.date : defaultDateFor(month)));

  const usdValue = Number(usd);
  const rateValue = Number(rate);
  const total = usdValue > 0 && rateValue > 0 ? usdValue * rateValue : null;

  const save = async () => {
    if (!(usdValue > 0)) return toast('أدخل الراتب بالدولار', 'error');
    if (!(rateValue > 0)) return toast('أدخل سعر القبض', 'error');
    if (!date) return toast('اختر تاريخ القبض', 'error');

    const when = fromInputDate(date);
    const key = monthKeyOf(when);
    const duplicate = transactions.find((t) => t.isSalary && monthKeyOf(t.date) === key && t.id !== editing?.id);
    if (duplicate) return toast(`راتب ${monthLabel(key)} مسجّل سابقاً، عدّله بدلاً من ذلك`, 'error');

    setBusy(true);
    try {
      await saveSalary(uid, { usd: usdValue, rate: rateValue, date: when }, editing?.id ?? null);
      setMonth(key);
      toast(editing ? 'تم تعديل الراتب ✓' : 'تم تسجيل الراتب ✓');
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
      await deleteTransaction(uid, editing.id);
      toast('تم حذف الراتب');
      onClose();
    } catch (err) {
      toast(dataErrorMessage(err), 'error');
      setBusy(false);
    }
  };

  return (
    <>
      <Sheet
        title={editing ? 'تعديل راتب الشهر' : 'تسجيل راتب الشهر'}
        onClose={onClose}
        footer={
          <div className="flex gap-3">
            {editing ? (
              <Button variant="danger" onClick={() => setConfirming(true)} disabled={busy}>
                حذف
              </Button>
            ) : null}
            <Button block onClick={save} loading={busy}>
              {editing ? 'حفظ التعديل' : 'تسجيل الراتب'}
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

          <div className="grid grid-cols-2 gap-3">
            <Field label="الراتب بالدولار" htmlFor="salary-usd">
              <input
                id="salary-usd"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                placeholder="0"
                value={usd}
                onChange={(event) => setUsd(event.target.value)}
                className={`${inputClass} num text-lg font-semibold`}
              />
            </Field>
            <Field
              label="سعر القبض (ل.س لكل دولار)"
              htmlFor="salary-rate"
              hint={lastRate ? `آخر راتب قُبض بسعر ${lastRate}` : 'السعر الذي قُبض به فعلاً'}
            >
              <input
                id="salary-rate"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={rate}
                onChange={(event) => setRate(event.target.value)}
                className={`${inputClass} num text-lg font-semibold`}
              />
            </Field>
          </div>

          <div className="rounded-2xl border border-brand-300/25 bg-brand-300/8 p-4">
            <p className="text-xs text-subtle">الراتب بالليرة السورية</p>
            <p className="mt-1 text-2xl font-bold text-brand-200">
              {total !== null ? <Money value={total} currency={BASE_CURRENCY} /> : '—'}
            </p>
            <p className="mt-2 text-xs text-subtle">
              تقديري الإعدادات: {view.settings.fxRate} ل.س لكل دولار بتاريخ {view.settings.fxDate}. الراتب يُسجَّل بالسعر الذي
              قُبض به فعلاً.
            </p>
          </div>

          <Field label="تاريخ القبض" htmlFor="salary-date">
            <input
              id="salary-date"
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={inputClass}
            />
          </Field>
        </form>
      </Sheet>
      {confirming ? (
        <ConfirmDialog
          title="حذف الراتب"
          text="حذف تسجيل راتب هذا الشهر؟"
          confirmLabel="حذف"
          onConfirm={() => void remove()}
          onCancel={() => setConfirming(false)}
        />
      ) : null}
    </>
  );
}
