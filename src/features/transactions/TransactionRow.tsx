import { ArrowDownLeft, ArrowUpRight, PiggyBank, type LucideIcon } from 'lucide-react';
import { cx } from '../../lib/cx';
import { formatMoney, toBase, USD, BASE_CURRENCY } from '../../lib/finance';
import { Money } from '../../components/ui';
import type { Transaction, TxType } from '../../types';

const META: Record<TxType, { icon: LucideIcon; bg: string; text: string; sign: string }> = {
  income: { icon: ArrowDownLeft, bg: 'bg-income/15 text-income', text: 'text-income', sign: '+' },
  expense: { icon: ArrowUpRight, bg: 'bg-expense/15 text-expense', text: 'text-expense', sign: '−' },
  savings: { icon: PiggyBank, bg: 'bg-savings/15 text-savings', text: 'text-savings', sign: '' },
};

/** صف عملية: نوعها، وصفها، ومبلغها مع مكافئه بالليرة إن كان بالدولار */
export function TransactionRow({ tx, onClick }: { tx: Transaction; onClick: () => void }) {
  const meta = META[tx.type];
  const Icon = meta.icon;
  const title = tx.isSalary ? 'راتب الشهر' : tx.note || tx.category;

  // التحويل يُوصف باتجاهه، والمصروف أو السداد من المدخرات يُذكر مصدره
  const savingsKind =
    tx.type === 'savings' ? (tx.direction === 'withdraw' ? 'سحب من المدخرات' : 'تحويل إلى المدخرات') : null;

  const details = [
    tx.item,
    tx.isDebt ? 'دين' : tx.type === 'savings' ? null : tx.category,
    savingsKind,
    tx.type === 'expense' && tx.pocket === 'savings' ? 'من المدخرات' : null,
    tx.type === 'savings' && tx.toAmount ? `استلمت ${formatMoney(tx.toAmount)} ${tx.toCurrency ?? ''}`.trim() : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const equivalent = tx.currency === USD ? toBase(tx.amount, tx.currency, tx.rate) : null;

  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-start transition-colors hover:bg-white/5"
    >
      <span className={cx('grid size-10 shrink-0 place-items-center rounded-xl', meta.bg)} aria-hidden="true">
        <Icon size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{title}</span>
        <span className="block truncate text-xs text-subtle">{details}</span>
      </span>
      <span className="shrink-0 text-end">
        <span className={cx('num block whitespace-nowrap font-semibold', meta.text)} dir="ltr">
          {meta.sign}
          {formatMoney(tx.amount)}
          <small className="ms-1 text-[0.72em] font-medium text-muted">{tx.currency}</small>
        </span>
        {equivalent !== null ? (
          <Money value={equivalent} currency={BASE_CURRENCY} className="text-xs text-subtle" />
        ) : null}
      </span>
    </button>
  );
}
