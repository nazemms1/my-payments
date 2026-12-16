import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeftRight, Copy, Mic, MicOff, Trash2, Wand2 } from 'lucide-react';
import { APP_SETTINGS } from '../../config/app';
import { Button, Field, IconButton, Money, Segmented, Sheet, invalidClass, useToast } from '../../components/ui';
import { useFinance } from '../../finance/FinanceProvider';
import { createTransaction, deleteTransaction, updateTransaction } from '../../data/repository';
import { dataErrorMessage } from '../../lib/errors';
import { BASE_CURRENCY, USD, exchangeRate, monthKeyOf, walletBalance } from '../../lib/finance';
import { defaultDateFor, fromInputDate, toInputDate } from '../../lib/format';
import { cx } from '../../lib/cx';
import { CATEGORIES, categoryForType, parseTransaction } from '../../lib/parser';
import { cleanItemName, findItem, ITEM_MAX_LENGTH, itemKey, resolveItemName, summarizeItems, type ItemSummary } from '../../lib/items';
import {
  baseHint,
  buildTransaction,
  emptyTransactionValues,
  validateTransaction,
  valuesFromParsed,
  valuesFromTransaction,
  type TransactionField,
  type TransactionFormValues,
} from '../../lib/transactionForm';
import type { Pocket, SavingsDirection, Transaction, TxType } from '../../types';
import { useSpeech } from '../voice/useSpeech';
import { CurrencyPicker } from './CurrencyPicker';

const TYPE_OPTIONS: ReadonlyArray<{ value: TxType; label: string }> = [
  { value: 'expense', label: 'مصروف' },
  { value: 'income', label: 'دخل' },
  { value: 'exchange', label: 'صرف عملة' },
  { value: 'savings', label: 'مدخرات' },
];

const DIRECTION_OPTIONS: ReadonlyArray<{ value: SavingsDirection; label: string }> = [
  { value: 'deposit', label: 'إلى المدخرات' },
  { value: 'withdraw', label: 'إلى المحفظة' },
];

const ADJUSTMENT_OPTIONS: ReadonlyArray<{ value: SavingsDirection; label: string }> = [
  { value: 'deposit', label: 'زيادة في الرصيد' },
  { value: 'withdraw', label: 'نقص من الرصيد' },
];

/** شرح كل نوع بلغة بسيطة، لأن الفرق بين المدخرات والصرف ليس واضحاً من الحقول وحدها */
const MODE_NOTES = {
  exchange:
    'صرف عملة: يخرج المبلغ من محفظة العملة التي تدفعها، ويدخل المستلم إلى محفظة العملة الأخرى. لا يُحسب دخلاً ولا مصروفاً، ولا يمسّ المدخرات.',
  deposit:
    'إيداع في المدخرات: يخرج المبلغ من محفظتك ويُحفظ في المدخرات بعملته. المدخرات ليست في يدك للإنفاق، وتعود إلى المحفظة بالسحب، أو تُنفق منها إن اخترتها كمصدر.',
  withdraw: 'سحب من المدخرات: يعود المبلغ من المدخرات إلى محفظتك. المستلم بالليرة يُضاف إلى محفظة الليرة.',
  adjustment:
    'تسوية الرصيد: تُسجَّل الفرق بين ما تملكه فعلاً وما تُظهره المحفظة، فيطابقها. لا تُحسب دخلاً ولا مصروفاً.',
} as const;

const POCKET_OPTIONS: ReadonlyArray<{ value: Pocket; label: string }> = [
  { value: 'cash', label: 'من المحفظة' },
  { value: 'savings', label: 'من المدخرات' },
];

const EXAMPLE = 'صرفت خمسة وعشرين ليرة على الغداء';

/** معرّف كل حقل في الصفحة، لنقل التركيز إليه عند الخطأ */
const FIELD_IDS: Record<TransactionField, string> = {
  type: 'tx-type',
  amount: 'tx-amount',
  currency: 'tx-currency',
  rate: 'tx-rate',
  toAmount: 'tx-to-amount',
  toCurrency: 'tx-to-currency',
  item: 'tx-item',
  date: 'tx-date',
};

type FieldErrors = Partial<Record<TransactionField, string>>;

const inputClass = 'field-input';

/** يحذف خطأ حقل بعينه عند تعديله، وتبقى أخطاء الحقول الأخرى */
function withoutError(errors: FieldErrors, key: string): FieldErrors {
  if (!(key in errors)) return errors;
  const next: FieldErrors = { ...errors };
  delete next[key as TransactionField];
  return next;
}

interface TransactionSheetProps {
  editing: Transaction | null;
  initialType: TxType | null;
  /** مخصص يبدأ به عملية جديدة، مثل فتح «السيارة» لإضافة عملية عليها */
  initialItem: string | null;
  onClose: () => void;
}

/**
 * نافذة العملية: مصروف أو دخل أو تحويل بين المحفظة والمدخرات في الاتجاهين، مع الدفع من المدخرات.
 * تُدخل بالصوت أو بالنص أو يدوياً، وتُعدّل عملية موجودة أو تنسخها كعملية جديدة بتاريخ اليوم.
 */
export function TransactionSheet({ editing, initialType, initialItem, onClose }: TransactionSheetProps) {
  const { uid, month, setMonth, view, transactions } = useFinance();
  const toast = useToast();
  const fxRate = view.settings.fxRate;

  /** المخصصات الموجودة، لتُقترح وتُعرض إجماليها أثناء الكتابة */
  const items = useMemo(() => summarizeItems(transactions, month, fxRate), [transactions, month, fxRate]);
  /** أحدث المخصصات استخداماً، لتظهر شرائح لاختيارها بنقرة واحدة */
  const recentItems = useMemo(
    () => [...items].sort((a, b) => b.lastDate.getTime() - a.lastDate.getTime()).slice(0, 8),
    [items],
  );

  /** العملية المعدَّلة، أو null عند الإنشاء */
  const [target, setTarget] = useState<Transaction | null>(editing);
  const [values, setValues] = useState<TransactionFormValues>(() => {
    if (editing) return valuesFromTransaction(editing, fxRate);
    const fresh = emptyTransactionValues(initialType ?? 'expense', fxRate, defaultDateFor(month));
    // فتح عملية من مخصص موجود يملأ اسمه وتصنيف آخر عملية فيه
    const known = initialItem ? findItem(initialItem, items) : undefined;
    if (!known) return { ...fresh, item: initialItem ?? '' };
    return {
      ...fresh,
      type: 'expense',
      item: known.name,
      category: CATEGORIES.expense.includes(known.lastCategory) ? known.lastCategory : fresh.category,
    };
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [transcript, setTranscript] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const amountRef = useRef<HTMLInputElement>(null);
  const isNew = target === null;

  // على الحاسوب يبدأ المؤشر في خانة المبلغ مباشرة، أما على الجوال فلا يفتح لوحة المفاتيح تلقائياً
  useEffect(() => {
    if (!editing && window.matchMedia('(min-width: 1024px)').matches) amountRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = <K extends keyof TransactionFormValues>(key: K, value: TransactionFormValues[K]) => {
    setValues((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => withoutError(prev, key));
  };

  const applyText = (text: string) => {
    const parsed = parseTransaction(text);
    if (parsed.amount === null) {
      toast('لم أجد مبلغاً في النص، جرّب مثلاً: صرفت عشرة آلاف على البنزين', 'error');
      return;
    }
    setErrors({});
    setValues((prev) => valuesFromParsed(parsed, fxRate, fromInputDate(prev.date)));
  };

  const speech = useSpeech({
    continuous: false,
    onFinal: (text) => {
      setTranscript(text);
      applyText(text);
    },
  });

  const changeType = (type: TxType) =>
    setValues((prev) => ({ ...prev, type, category: categoryForType(type, prev.category) }));

  const swapAmounts = () => {
    setValues((prev) => ({
      ...prev,
      amount: prev.toAmount,
      currency: prev.toCurrency,
      toAmount: prev.amount,
      toCurrency: prev.currency,
    }));
    setErrors({});
  };

  const isUsd = values.currency.trim() === USD;
  const isSavings = values.type === 'savings';
  const isExpense = values.type === 'expense';
  const isExchange = values.type === 'exchange';
  const isAdjustment = values.type === 'adjustment';
  const isWithdraw = isSavings && values.direction === 'withdraw';
  const fromSavings = isExpense && values.pocket === 'savings';
  const currency = values.currency.trim();
  /** المتاح في المدخرات بعملة المبلغ، ويُعرض حين يكون المال خارجاً منها */
  const available = view.holdings[currency] ?? 0;
  /** المتاح في المحفظة بعملة المبلغ، دون هذه العملة نفسها إن كانت تُعدَّل */
  const cashAvailable = walletBalance(
    transactions.filter((t) => t.id !== target?.id),
    currency,
  );
  const amountValue = Number(values.amount) || 0;
  const overAvailable = (isWithdraw || fromSavings) && amountValue > available + 0.005;
  const overCash = isExchange && amountValue > cashAvailable + 0.005;
  const baseValue = isUsd && !isExchange && !isAdjustment ? baseHint(values.amount, values.currency, values.rate) : null;
  /** سعر البيع الضمني للسحب بالدولار: المستلم بالليرة مقسوماً على المبلغ */
  const impliedRate =
    isWithdraw && isUsd && amountValue > 0 && Number(values.toAmount) > 0 ? Number(values.toAmount) / amountValue : null;
  /** سعر التصريف الضمني من المبلغين: سعر الدولار بالليرة إن كان الزوج كذلك، وإلا نسبة المبلغين */
  const exchangeTo = Number(values.toAmount) || 0;
  const exchangeHint = (() => {
    if (!isExchange || !(amountValue > 0) || !(exchangeTo > 0)) return null;
    const price = exchangeRate(amountValue, currency, exchangeTo, values.toCurrency.trim());
    if (price !== null) {
      return (
        <span>
          سعر الدولار الضمني <span className="num">{price.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span> ل.س
        </span>
      );
    }
    return (
      <span>
        1 {currency} = <span className="num">{(exchangeTo / amountValue).toLocaleString('en-US', { maximumFractionDigits: 4 })}</span>{' '}
        {values.toCurrency.trim()}
      </span>
    );
  })();
  const mode = isExchange ? 'exchange' : isWithdraw ? 'withdraw' : isSavings ? 'deposit' : isAdjustment ? 'adjustment' : null;

  const focusField = (field: TransactionField) => document.getElementById(FIELD_IDS[field])?.focus();

  /** كتابة اسم المخصص: إن طابق مخصصاً موجوداً يقترح تصنيف آخر عملية فيه */
  const typeItem = (raw: string) => {
    const match = findItem(raw, items);
    setValues((prev) => ({
      ...prev,
      item: raw,
      category: match && CATEGORIES.expense.includes(match.lastCategory) ? match.lastCategory : prev.category,
    }));
    setErrors((prev) => withoutError(prev, 'item'));
  };

  const currentItem = findItem(values.item, items);
  const currentItemKey = itemKey(values.item);

  const save = async () => {
    const date = values.date ? fromInputDate(values.date) : null;
    // المخصص يُحفظ باسمه الموجود إن طابقه، حتى لا يتكرر بكتابة مختلفة
    const next: TransactionFormValues = { ...values, item: resolveItemName(values.item, items) ?? '' };
    const problems = validateTransaction(next, date);
    if (problems.length > 0) {
      setErrors(Object.fromEntries(problems.map((p) => [p.field, p.message])) as FieldErrors);
      focusField(problems[0].field);
      toast('أكمل الحقول المعلّمة بالأحمر', 'error');
      return;
    }

    const built = buildTransaction(next, date);
    if (!built.ok) {
      toast(built.error, 'error');
      return;
    }

    setBusy(true);
    try {
      if (target) await updateTransaction(uid, target.id, built.value);
      else await createTransaction(uid, built.value);
      setMonth(monthKeyOf(built.value.date));
      toast(target ? 'تم حفظ التعديل ✓' : 'تم الحفظ ✓');
      onClose();
    } catch (err) {
      toast(dataErrorMessage(err), 'error');
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!target) return;
    setBusy(true);
    try {
      await deleteTransaction(uid, target.id);
      toast('تم حذف العملية');
      onClose();
    } catch (err) {
      toast(dataErrorMessage(err), 'error');
      setBusy(false);
      setConfirmDelete(false);
    }
  };

  /** نسخ العملية الحالية كعملية جديدة بتاريخ اليوم، دون أن تُعدَّل الأصلية */
  const copyAsNew = () => {
    setTarget(null);
    setConfirmDelete(false);
    setErrors({});
    setValues((prev) => ({ ...prev, date: toInputDate(new Date()) }));
  };

  const voiceStatus = speech.error
    ? speech.error
    : speech.listening
      ? 'أنا أستمع… قل العملية ثم توقف قليلاً'
      : speech.supported
        ? 'اضغط الميكروفون وتكلم'
        : 'المتصفح لا يدعم الصوت، اكتب الجملة';

  return (
    <Sheet
      open
      title={target ? 'تعديل عملية' : 'عملية جديدة'}
      onClose={onClose}
      wide
      footer={
        target ? (
          confirmDelete ? (
            <div className="grid gap-3">
              <p className="text-center text-sm text-rose-200">حذف هذه العملية نهائياً؟ لا يمكن التراجع عنه.</p>
              <div className="grid grid-cols-2 gap-3">
                <Button variant="ghost" onClick={() => setConfirmDelete(false)} disabled={busy}>
                  تراجع
                </Button>
                <Button variant="danger" onClick={remove} disabled={busy}>
                  نعم، احذف
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-[auto_auto_minmax(0,1fr)] gap-3">
              <Button variant="danger" onClick={() => setConfirmDelete(true)} disabled={busy} aria-label="حذف العملية" className="px-4">
                <Trash2 size={16} aria-hidden="true" />
              </Button>
              <Button variant="ghost" onClick={copyAsNew} disabled={busy}>
                <Copy size={16} aria-hidden="true" />
                نسخ
              </Button>
              <Button block onClick={save} disabled={busy}>
                {busy ? 'جارٍ الحفظ…' : 'حفظ التعديل'}
              </Button>
            </div>
          )
        ) : (
          <Button block onClick={save} disabled={busy}>
            {busy ? 'جارٍ الحفظ…' : 'حفظ العملية'}
          </Button>
        )
      }
    >
      <form
        className="grid gap-5"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        {isNew ? (
          <section className="grid gap-2.5 rounded-2xl border border-white/10 bg-black/20 p-3.5" aria-label="الإدخال بالصوت أو بالنص">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => (speech.listening ? speech.stop() : speech.start())}
                disabled={!speech.supported}
                aria-label={speech.listening ? 'إيقاف التسجيل' : 'ابدأ التسجيل الصوتي'}
                className={cx(
                  'grid size-11 shrink-0 place-items-center rounded-full transition',
                  speech.listening ? 'bg-over text-white ring-4 ring-over/30' : 'bg-brand-300 text-brand-950 disabled:opacity-40',
                )}
              >
                {speech.listening ? <MicOff size={18} /> : <Mic size={18} />}
              </button>
              <div className="min-w-0 flex-1">
                <p className={cx('text-sm font-semibold', speech.error && 'text-rose-300')} aria-live="polite">
                  {voiceStatus}
                </p>
                <p className="truncate text-xs text-subtle" aria-live="polite">
                  {speech.interim || `مثال: ${EXAMPLE}`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="tx-transcript" className="sr-only">
                نص العملية
              </label>
              <input
                id="tx-transcript"
                type="text"
                value={transcript}
                onChange={(event) => setTranscript(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    applyText(transcript);
                  }
                }}
                placeholder="أو اكتب الجملة هنا ثم اضغط Enter"
                className={cx(inputClass, 'h-10 py-2 text-sm')}
              />
              <IconButton label="تعبئة الحقول من النص" onClick={() => applyText(transcript)} disabled={!transcript.trim()}>
                <Wand2 size={16} />
              </IconButton>
            </div>
          </section>
        ) : null}

        <Segmented label="نوع العملية" value={values.type} options={TYPE_OPTIONS} onChange={changeType} />

        {isSavings ? (
          <Segmented
            label="اتجاه التحويل"
            value={values.direction}
            options={DIRECTION_OPTIONS}
            onChange={(direction) => update('direction', direction)}
          />
        ) : null}

        {isAdjustment ? (
          <Segmented
            label="اتجاه التسوية"
            value={values.direction}
            options={ADJUSTMENT_OPTIONS}
            onChange={(direction) => update('direction', direction)}
          />
        ) : null}

        {mode ? <p className="rounded-xl bg-white/5 px-3 py-2 text-xs leading-relaxed text-ink-2">{MODE_NOTES[mode]}</p> : null}

        <Field
          label={isWithdraw ? 'المبلغ الذي تسحبه من المدخرات' : isExchange ? 'المبلغ الذي تدفعه' : 'المبلغ'}
          htmlFor="tx-amount"
          error={errors.amount}
        >
          <input
            id="tx-amount"
            ref={amountRef}
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            placeholder="0"
            aria-invalid={Boolean(errors.amount)}
            value={values.amount}
            onChange={(event) => update('amount', event.target.value)}
            className={cx(inputClass, 'num h-14 text-2xl font-bold', invalidClass(errors.amount))}
          />
        </Field>

        <CurrencyPicker
          id="tx-currency"
          label={isWithdraw ? 'عملة المدخرات' : isExchange ? 'العملة التي تدفعها' : 'العملة'}
          value={values.currency}
          onChange={(next) => update('currency', next)}
          error={errors.currency}
        />
        {isExchange ? <AvailableNote currency={currency} available={cashAvailable} over={overCash} label="المتاح في المحفظة" /> : null}

        {isExpense ? (
          <div className="grid gap-2">
            <Segmented label="مصدر المبلغ" value={values.pocket} options={POCKET_OPTIONS} onChange={(pocket) => update('pocket', pocket)} />
            {fromSavings ? <AvailableNote currency={currency} available={available} over={overAvailable} /> : null}
          </div>
        ) : null}

        {isWithdraw ? <AvailableNote currency={currency} available={available} over={overAvailable} /> : null}

        {isUsd && !isWithdraw && !isExchange && !isAdjustment ? (
          <Field
            label="سعر الصرف (ل.س لكل دولار)"
            htmlFor="tx-rate"
            error={errors.rate}
            hint={
              baseValue !== null ? (
                <span>
                  يساوي <Money value={baseValue} currency={BASE_CURRENCY} className="text-ink-2" />. أدخل السعر الفعلي لهذه العملية.
                </span>
              ) : (
                'أدخل السعر الذي تم به الصرف فعلاً'
              )
            }
          >
            <input
              id="tx-rate"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              aria-invalid={Boolean(errors.rate)}
              value={values.rate}
              onChange={(event) => update('rate', event.target.value)}
              className={cx(inputClass, 'num', invalidClass(errors.rate))}
            />
          </Field>
        ) : null}

        {isWithdraw ? (
          <Field
            label="المبلغ الذي تستلمه في المحفظة بالليرة السورية"
            htmlFor="tx-to-amount"
            error={errors.toAmount}
            hint={
              impliedRate !== null ? (
                <span>
                  سعر البيع الضمني{' '}
                  <span className="num">{impliedRate.toLocaleString('en-US', { maximumFractionDigits: 2 })}</span> ل.س لكل {currency}
                </span>
              ) : (
                'يُضاف هذا المبلغ إلى رصيد المحفظة'
              )
            }
          >
            <input
              id="tx-to-amount"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              placeholder="0"
              aria-invalid={Boolean(errors.toAmount)}
              value={values.toAmount}
              onChange={(event) => update('toAmount', event.target.value)}
              className={cx(inputClass, 'num', invalidClass(errors.toAmount))}
            />
          </Field>
        ) : null}

        {isExchange ? (
          <section className="grid gap-4 rounded-2xl border border-white/10 bg-black/15 p-4" aria-label="المبلغ الذي تستلمه">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-ink-2">ما تستلمه في محفظته</p>
              <IconButton label="تبديل المبلغين" onClick={swapAmounts}>
                <ArrowLeftRight size={16} />
              </IconButton>
            </div>
            <Field label="المبلغ الذي تستلمه" htmlFor="tx-to-amount" error={errors.toAmount} hint={exchangeHint ?? 'يُضاف إلى محفظة هذه العملة فوراً'}>
              <input
                id="tx-to-amount"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                placeholder="0"
                aria-invalid={Boolean(errors.toAmount)}
                value={values.toAmount}
                onChange={(event) => update('toAmount', event.target.value)}
                className={cx(inputClass, 'num', invalidClass(errors.toAmount))}
              />
            </Field>
            <CurrencyPicker
              id="tx-to-currency"
              label="العملة التي تستلمها"
              value={values.toCurrency}
              onChange={(next) => update('toCurrency', next)}
              error={errors.toCurrency}
            />
          </section>
        ) : null}

        {isSavings && !isWithdraw ? (
          <section className="grid gap-4 rounded-2xl border border-white/10 bg-black/15 p-4" aria-label="ما تشتريه بالمبلغ">
            <div>
              <p className="text-sm font-semibold text-ink-2">ما تشتريه بهذا المبلغ (اختياري)</p>
              <p className="mt-1 text-xs text-subtle">
                مثل الذهب: تُحفظ كميته في المدخرات. للصرف بين الليرة والدولار استخدم «صرف عملة».
              </p>
            </div>
            <Field label="الكمية" htmlFor="tx-to-amount" error={errors.toAmount}>
              <input
                id="tx-to-amount"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                placeholder="0"
                aria-invalid={Boolean(errors.toAmount)}
                value={values.toAmount}
                onChange={(event) => update('toAmount', event.target.value)}
                className={cx(inputClass, 'num', invalidClass(errors.toAmount))}
              />
            </Field>
            <CurrencyPicker
              id="tx-to-currency"
              label="نوع الأصل"
              value={values.toCurrency}
              onChange={(next) => update('toCurrency', next)}
              error={errors.toCurrency}
            />
          </section>
        ) : null}

        {isExpense ? (
          <section className="grid gap-3 rounded-2xl border border-white/10 bg-black/15 p-4" aria-label="المخصص">
            <Field label="المخصص (اختياري)" htmlFor="tx-item" error={errors.item} hint="مثل: السيارة أو الكهرباء، لتجمع عليه عملياته">
              <input
                id="tx-item"
                type="text"
                list="item-options"
                autoComplete="off"
                maxLength={ITEM_MAX_LENGTH}
                placeholder="اكتب اسماً جديداً أو اختر سابقاً"
                aria-invalid={Boolean(errors.item)}
                value={values.item}
                onChange={(event) => typeItem(event.target.value)}
                className={cx(inputClass, invalidClass(errors.item))}
              />
            </Field>

            {recentItems.length > 0 ? (
              <div role="group" aria-label="مخصصات سابقة" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                {recentItems.map((item) => {
                  const active = currentItemKey !== '' && itemKey(item.name) === currentItemKey;
                  return (
                    <button
                      key={itemKey(item.name)}
                      type="button"
                      className="chip shrink-0"
                      aria-pressed={active}
                      onClick={() => typeItem(item.name)}
                    >
                      {item.name}
                    </button>
                  );
                })}
              </div>
            ) : null}

            <ItemNote name={cleanItemName(values.item)} item={currentItem} />
          </section>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="التصنيف" htmlFor="tx-category">
            <select
              id="tx-category"
              value={values.category}
              onChange={(event) => update('category', event.target.value)}
              className={inputClass}
            >
              {CATEGORIES[values.type].map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field label="التاريخ" htmlFor="tx-date" error={errors.date}>
            <input
              id="tx-date"
              type="date"
              aria-invalid={Boolean(errors.date)}
              value={values.date}
              onChange={(event) => update('date', event.target.value)}
              className={cx(inputClass, invalidClass(errors.date))}
            />
          </Field>
        </div>

        <Field label="الغرض / ملاحظة" htmlFor="tx-note">
          <input
            id="tx-note"
            type="text"
            placeholder="مثال: غداء مع العائلة"
            value={values.note}
            onChange={(event) => update('note', event.target.value)}
            className={inputClass}
          />
        </Field>
      </form>
      <datalist id="currency-options">
        {APP_SETTINGS.currencies.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <datalist id="item-options">
        {items.map((item) => (
          <option key={itemKey(item.name)} value={item.name} />
        ))}
      </datalist>
    </Sheet>
  );
}

/** سطر تحت حقل المخصص: إن كان جديداً يُخبَر المستخدم بإنشائه، وإن كان موجوداً يُعرض إجماله حتى الآن */
function ItemNote({ name, item }: { name: string; item: ItemSummary | undefined }) {
  if (!name) return null;
  if (!item) {
    return (
      <p className="text-xs text-subtle" aria-live="polite">
        مخصص جديد: سيُنشأ «{name}» بهذه العملية
      </p>
    );
  }
  return (
    <p className="text-xs text-subtle" aria-live="polite">
      مخصص «{item.name}»: <span className="num text-ink-2">{item.count}</span> {item.count === 1 ? 'عملية' : 'عمليات'} حتى الآن، إجماليها{' '}
      <Money value={item.total} className="text-ink-2" />
    </p>
  );
}

/** تنبيه المتاح: لا يمنع الحفظ، لكنه يظهر حين يتجاوز المبلغ المتاح */
function AvailableNote({
  currency,
  available,
  over,
  label = 'المتاح في المدخرات',
}: {
  currency: string;
  available: number;
  over: boolean;
  label?: string;
}) {
  if (!currency) return null;
  return (
    <p className={over ? 'text-xs font-medium text-rose-300' : 'text-xs text-subtle'} aria-live="polite">
      {label}: <Money value={available} currency={currency} className="text-ink-2" />
      {over ? ' · المبلغ أكبر من المتاح' : ''}
    </p>
  );
}
