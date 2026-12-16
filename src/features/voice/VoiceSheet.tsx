import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Trash2 } from 'lucide-react';
import { Button, CurrencyList, Field, Money, Segmented, Sheet, useToast } from '../../components/ui';
import { useFinance } from '../../finance/FinanceProvider';
import { createTransactions } from '../../data/repository';
import { dataErrorMessage } from '../../lib/errors';
import { BASE_CURRENCY, USD, monthKeyOf } from '../../lib/finance';
import { fromInputDate } from '../../lib/format';
import { cx } from '../../lib/cx';
import { CATEGORIES, parseTransaction } from '../../lib/parser';
import {
  baseHint,
  buildTransaction,
  valuesFromParsed,
  type TransactionFormValues,
  type TransactionInput,
} from '../../lib/transactionForm';
import type { TxType } from '../../types';
import { useSpeech } from './useSpeech';

interface Draft {
  id: number;
  raw: string;
  values: TransactionFormValues;
  error: string | null;
}

const TYPE_OPTIONS: ReadonlyArray<{ value: TxType; label: string }> = [
  { value: 'expense', label: 'مصروف' },
  { value: 'income', label: 'دخل' },
  { value: 'exchange', label: 'صرف عملة' },
  { value: 'savings', label: 'مدخرات' },
];

const inputClass = 'field-input';

/**
 * التسجيل الصوتي المتواصل: كل عبارة تصبح مسودة يختار المستخدم نوعها ويعدّلها،
 * ثم تُحفظ كل المسودات الصالحة دفعة واحدة.
 */
export function VoiceSheet({ onClose }: { onClose: () => void }) {
  const { uid, view, setMonth } = useFinance();
  const toast = useToast();
  const fxRate = view.settings.fxRate;
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [busy, setBusy] = useState(false);
  const nextId = useRef(0);

  const speech = useSpeech({
    continuous: true,
    onFinal: (text) => addDraft(text),
  });

  // يبدأ الاستماع فور فتح النافذة
  useEffect(() => {
    speech.start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function addDraft(text: string): void {
    const raw = text.trim();
    if (!raw) return;
    const parsed = parseTransaction(raw);
    nextId.current += 1;
    const id = nextId.current;
    const values = valuesFromParsed(parsed, fxRate, new Date());
    setDrafts((prev) => [{ id, raw, values, error: null }, ...prev]);
  }

  const patch = (id: number, changes: Partial<TransactionFormValues>) =>
    setDrafts((prev) =>
      prev.map((d) => (d.id === id ? { ...d, values: { ...d.values, ...changes }, error: null } : d)),
    );

  const changeType = (id: number, type: TxType) =>
    setDrafts((prev) =>
      prev.map((d) => {
        if (d.id !== id) return d;
        const category = CATEGORIES[type].includes(d.values.category) ? d.values.category : CATEGORIES[type][CATEGORIES[type].length - 1];
        return { ...d, values: { ...d.values, type, category }, error: null };
      }),
    );

  const remove = (id: number) => setDrafts((prev) => prev.filter((d) => d.id !== id));

  const save = async () => {
    const ready: TransactionInput[] = [];
    const pending: Draft[] = [];
    for (const draft of drafts) {
      const built = buildTransaction(draft.values, draft.values.date ? fromInputDate(draft.values.date) : null);
      if (built.ok) ready.push(built.value);
      else pending.push({ ...draft, error: built.error });
    }

    if (ready.length === 0) {
      setDrafts(pending);
      toast('أكمل البيانات الناقصة في البطاقات المعلّمة', 'error');
      return;
    }

    setBusy(true);
    try {
      await createTransactions(uid, ready);
      const last = ready[ready.length - 1];
      setMonth(monthKeyOf(last.date));
      if (pending.length === 0) {
        toast(`تم حفظ ${ready.length} ${ready.length === 1 ? 'عملية' : 'عمليات'} ✓`);
        onClose();
      } else {
        setDrafts(pending);
        toast(`حُفظت ${ready.length}، وبقيت ${pending.length} تحتاج استكمالاً`, 'error');
      }
    } catch (err) {
      toast(dataErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const listening = speech.listening;
  const status = speech.error
    ? speech.error
    : listening
      ? 'أنا أستمع… قل العملية ثم توقف قليلاً'
      : speech.supported
        ? 'توقف التسجيل. اضغط الميكروفون للمتابعة'
        : 'المتصفح لا يدعم التعرف على الصوت. استخدم Chrome أو Edge.';

  return (
    <Sheet
      open
      title="تسجيل صوتي"
      onClose={onClose}
      wide
      footer={
        <Button block onClick={save} disabled={busy || drafts.length === 0}>
          {drafts.length === 0
            ? 'لا توجد عمليات بعد'
            : `حفظ ${drafts.length} ${drafts.length === 1 ? 'عملية' : 'عمليات'}`}
        </Button>
      }
    >
      <div className="grid gap-5">
        <CurrencyList />
        <section className="flex items-center gap-4 rounded-2xl border border-white/10 bg-black/20 p-4">
          <button
            type="button"
            onClick={() => (listening ? speech.stop() : speech.start())}
            disabled={!speech.supported}
            aria-label={listening ? 'إيقاف التسجيل' : 'تشغيل التسجيل'}
            className={cx(
              'grid size-14 shrink-0 place-items-center rounded-full transition',
              listening ? 'bg-over text-white ring-4 ring-over/30' : 'bg-brand-300 text-brand-950 disabled:opacity-40',
            )}
          >
            {listening ? <MicOff size={22} /> : <Mic size={22} />}
          </button>
          <div className="min-w-0">
            <p className={cx('text-sm font-semibold', speech.error && 'text-rose-300')} aria-live="polite">
              {status}
            </p>
            <p className="mt-1 min-h-6 text-sm text-brand-200" aria-live="polite">
              {speech.interim}
            </p>
          </div>
        </section>

        <p className="text-sm leading-relaxed text-muted">
          قل كل عملية بجملة، مثل: «صرفت خمسة وعشرين ليرة على الغداء»، وتوقف قليلاً. تُضاف كل عملية هنا، فتختار نوعها
          وتعدّل ما يلزم، ثم تحفظ الكل مرة واحدة.
        </p>

        {drafts.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-white/15 px-4 py-6 text-center text-sm text-subtle">
            لم تُضف أي عملية بعد. ابدأ بالكلام.
          </p>
        ) : null}

        <div className="grid gap-4">
          {drafts.map((draft) => (
            <DraftCard
              key={draft.id}
              draft={draft}
              onPatch={(changes) => patch(draft.id, changes)}
              onType={(type) => changeType(draft.id, type)}
              onRemove={() => remove(draft.id)}
            />
          ))}
        </div>
      </div>
    </Sheet>
  );
}

function DraftCard({
  draft,
  onPatch,
  onType,
  onRemove,
}: {
  draft: Draft;
  onPatch: (changes: Partial<TransactionFormValues>) => void;
  onType: (type: TxType) => void;
  onRemove: () => void;
}) {
  const { values } = draft;
  const isUsd = values.currency.trim() === USD;
  // المبلغ المستلم يظهر للتحويل بين المدخرات والصرف بين العملات
  const hasReceived = values.type === 'savings' || values.type === 'exchange';
  const base = isUsd ? baseHint(values.amount, values.currency, values.rate) : null;
  const id = `d${draft.id}`;

  return (
    <article
      className={cx(
        'glass grid gap-4 p-4',
        draft.error && 'border-over/50 ring-1 ring-over/30',
      )}
      aria-label={`عملية: ${draft.raw}`}
    >
      <header className="flex items-start justify-between gap-3">
        <p className="min-w-0 text-sm text-muted">«{draft.raw}»</p>
        <button
          type="button"
          onClick={onRemove}
          aria-label="حذف هذه العملية"
          className="icon-btn size-8 shrink-0"
        >
          <Trash2 size={15} />
        </button>
      </header>

      <Segmented label="نوع العملية" value={values.type} options={TYPE_OPTIONS} onChange={onType} />

      <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-3">
        <Field label="المبلغ" htmlFor={`${id}-amount`}>
          <input
            id={`${id}-amount`}
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            placeholder="0"
            value={values.amount}
            onChange={(event) => onPatch({ amount: event.target.value })}
            className={cx(inputClass, 'num')}
          />
        </Field>
        <Field label="العملة" htmlFor={`${id}-currency`}>
          <input
            id={`${id}-currency`}
            list="currency-options"
            autoComplete="off"
            value={values.currency}
            onChange={(event) => onPatch({ currency: event.target.value })}
            className={inputClass}
          />
        </Field>
      </div>

      {isUsd ? (
        <Field
          label="سعر الصرف (ل.س لكل دولار)"
          htmlFor={`${id}-rate`}
          hint={
            base !== null ? (
              <span>
                يساوي <Money value={base} currency={BASE_CURRENCY} className="text-ink-2" />
              </span>
            ) : undefined
          }
        >
          <input
            id={`${id}-rate`}
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            value={values.rate}
            onChange={(event) => onPatch({ rate: event.target.value })}
            className={cx(inputClass, 'num')}
          />
        </Field>
      ) : null}

      {hasReceived ? (
        <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-3">
          <Field label="المبلغ المستلم" htmlFor={`${id}-to`}>
            <input
              id={`${id}-to`}
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={values.toAmount}
              onChange={(event) => onPatch({ toAmount: event.target.value })}
              className={cx(inputClass, 'num')}
            />
          </Field>
          <Field label="عملة المستلم" htmlFor={`${id}-tocur`}>
            <input
              id={`${id}-tocur`}
              list="currency-options"
              autoComplete="off"
              value={values.toCurrency}
              onChange={(event) => onPatch({ toCurrency: event.target.value })}
              className={inputClass}
            />
          </Field>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="التصنيف" htmlFor={`${id}-category`}>
          <select
            id={`${id}-category`}
            value={values.category}
            onChange={(event) => onPatch({ category: event.target.value })}
            className={inputClass}
          >
            {CATEGORIES[values.type].map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        <Field label="الغرض" htmlFor={`${id}-note`}>
          <input
            id={`${id}-note`}
            type="text"
            value={values.note}
            onChange={(event) => onPatch({ note: event.target.value })}
            className={inputClass}
          />
        </Field>
      </div>

      {draft.error ? <p className="text-sm text-rose-300">{draft.error}</p> : null}
    </article>
  );
}
