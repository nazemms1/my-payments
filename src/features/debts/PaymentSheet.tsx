import { useState } from 'react';
import { Button, Money, Segmented, Sheet, useToast } from '../../components/ui';
import { useFinance } from '../../finance/FinanceProvider';
import { setPaymentSource } from '../../data/repository';
import { dataErrorMessage } from '../../lib/errors';
import { walletBalance } from '../../lib/finance';
import { dayLabel } from '../../lib/format';
import type { Pocket, Transaction } from '../../types';

const POCKET_OPTIONS: ReadonlyArray<{ value: Pocket; label: string }> = [
  { value: 'cash', label: 'من المحفظة' },
  { value: 'savings', label: 'من المدخرات' },
];

/**
 * تفاصيل سداد على دين، وتغيير مصدره فقط. السداد لدين عليك يخرج من المحفظة أو المدخرات،
 * والسداد لدين لك يدخل المحفظة دائماً. المبلغ والتاريخ والدين لا يتغيران هنا.
 */
export function PaymentSheet({ payment, onClose }: { payment: Transaction; onClose: () => void }) {
  const { uid, view, transactions } = useFinance();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [pocket, setPocket] = useState<Pocket>(payment.pocket);

  const debt = view.debts.find((d) => d.id === payment.debtId);
  // السداد من دين عليك يصرف المال، ومن دين لك يقبضه
  const paysOut = payment.type === 'expense';
  const currency = payment.currency;
  // المتاح لو كان السداد من هذا المصدر: رصيد بلا هذه الحركة، ومدخرات بلا أثرها إن كانت منها
  const cashAvailable = walletBalance(
    transactions.filter((t) => t.id !== payment.id),
    currency,
  );
  const savingsAvailable = (view.holdings[currency] ?? 0) + (payment.pocket === 'savings' ? payment.amount : 0);
  const available = pocket === 'cash' ? cashAvailable : savingsAvailable;
  const over = paysOut && payment.amount > available + 0.005;
  const changed = pocket !== payment.pocket;

  const save = async () => {
    if (!changed) return;
    setBusy(true);
    try {
      await setPaymentSource(uid, payment.id, pocket);
      toast('تم تغيير مصدر السداد ✓');
      onClose();
    } catch (err) {
      toast(dataErrorMessage(err), 'error');
      setBusy(false);
    }
  };

  return (
    <Sheet
      title="سداد دين"
      onClose={onClose}
      footer={
        <Button block onClick={save} loading={busy} disabled={!paysOut || !changed}>
          {busy ? 'جارٍ الحفظ…' : 'حفظ مصدر السداد'}
        </Button>
      }
    >
      <div className="grid gap-5">
        <div className="rounded-2xl border border-white/10 bg-black/15 p-4">
          <p className="text-base font-bold">{debt?.person ?? 'دين'}</p>
          <p className="mt-1 text-sm text-subtle">
            <Money value={payment.amount} currency={currency} className="text-ink-2" /> · {dayLabel(payment.date, view.today)}
          </p>
        </div>

        {paysOut ? (
          <div className="grid gap-2">
            <Segmented label="مصدر السداد" showLabel value={pocket} options={POCKET_OPTIONS} onChange={setPocket} />
            <p className={over ? 'text-xs font-medium text-rose-300' : 'text-xs text-subtle'} aria-live="polite">
              المتاح {pocket === 'cash' ? 'في المحفظة' : 'في المدخرات'}: <Money value={available} currency={currency} className="text-ink-2" />
              {over ? ' · المبلغ أكبر من المتاح' : ''}
            </p>
            <p className="text-xs leading-relaxed text-subtle">
              تغيير المصدر ينقل أثر هذا السداد بين المحفظة والمدخرات. المبلغ والتاريخ والدين لا يتغيرون.
            </p>
          </div>
        ) : (
          <p className="text-xs leading-relaxed text-subtle">سداد مقبوض يدخل المحفظة دائماً، ولا يُغيَّر مصدره.</p>
        )}
      </div>
    </Sheet>
  );
}
