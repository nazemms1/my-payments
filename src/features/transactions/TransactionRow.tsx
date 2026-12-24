import { ArrowDown, ArrowLeftRight, ArrowUp, PiggyBank, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import { Money } from '../../components/ui';
import { cx } from '../../lib/cx';
import { BASE_CURRENCY, formatMoney, toBase, USD } from '../../lib/finance';
import type { Transaction, TxType } from '../../types';

const META: Record<TxType, { icon: LucideIcon; tile: string; text: string; sign: string }> = {
  income: { icon: ArrowDown, tile: 'bg-income/15 text-income', text: 'text-income', sign: '+' },
  expense: { icon: ArrowUp, tile: 'bg-expense/15 text-expense', text: 'text-expense', sign: '−' },
  savings: { icon: PiggyBank, tile: 'bg-savings/15 text-savings', text: 'text-savings', sign: '' },
  exchange: { icon: ArrowLeftRight, tile: 'bg-brand-300/15 text-brand-200', text: 'text-brand-200', sign: '−' },
  adjustment: { icon: SlidersHorizontal, tile: 'bg-white/10 text-ink-2', text: 'text-ink-2', sign: '' },
};

/** صف عملية: نوعها، وصفها، ومبلغها مع مكافئه بالليرة إن كان بالدولار. الفاصل بين الصفوف يبدأ بعد الأيقونة */
export function TransactionRow({ tx, onClick }: { tx: Transaction; onClick: () => void }) {
  const meta = META[tx.type];
  const Icon = meta.icon;
  const title = tx.isSalary ? 'راتب الشهر' : tx.note || tx.category;
  const isTransfer = tx.type === 'savings' || tx.type === 'exchange' || tx.type === 'adjustment';

  // التحويل يُوصف باتجاهه، والمصروف أو السداد من المدخرات يُذكر مصدره
  const savingsKind =
    tx.type === 'savings' ? (tx.direction === 'withdraw' ? 'سحب من المدخرات' : 'إيداع في المدخرات') : null;
  const received =
    (tx.type === 'exchange' || (tx.type === 'savings' && tx.direction === 'withdraw')) && tx.toAmount
      ? `استلمت ${formatMoney(tx.toAmount)} ${tx.toCurrency ?? ''}`.trim()
      : null;

  const details = [
    tx.item,
    tx.isDebt ? 'دين' : isTransfer ? null : tx.category,
    tx.type === 'exchange' ? 'صرف عملة' : null,
    tx.type === 'adjustment' ? `${tx.pocket === 'savings' ? 'المدخرات: ' : ''}${tx.direction === 'withdraw' ? 'نقص في الرصيد' : 'زيادة في الرصيد'}` : null,
    savingsKind,
    tx.type === 'expense' && tx.pocket === 'savings' ? 'من المدخرات' : null,
    received,
  ]
    .filter(Boolean)
    .join(' · ');

  const equivalent = tx.currency === USD ? toBase(tx.amount, tx.currency, tx.rate) : null;
  const sign = tx.type === 'adjustment' ? (tx.direction === 'withdraw' ? '−' : '+') : meta.sign;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-3 rounded-2xl px-2.5 text-start transition-colors hover:bg-white/4 active:bg-white/6"
    >
      <span className={cx('grid size-[42px] shrink-0 place-items-center rounded-[13px]', meta.tile)} aria-hidden="true">
        <Icon size={20} />
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-3 border-b border-line-soft py-2.5 group-last:border-transparent">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold leading-snug">{title}</span>
          <span className="block truncate text-xs leading-relaxed text-subtle">{details}</span>
        </span>
        <span className="shrink-0 text-end">
          <span className={cx('block whitespace-nowrap font-bold leading-snug', meta.text)} dir="ltr">
            {sign}
            <Money value={tx.amount} currency={tx.currency} className="align-bottom" />
          </span>
          {equivalent !== null ? (
            <span className="block text-xs text-subtle">
              <Money value={equivalent} currency={BASE_CURRENCY} />
            </span>
          ) : null}
        </span>
      </span>
    </button>
  );
}
