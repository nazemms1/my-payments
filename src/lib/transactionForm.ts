// قواعد نموذج العملية: تُستخدم في نافذة العملية وفي مسودات التسجيل الصوتي
import { BASE_CURRENCY, USD, exchangeRate, isWalletCurrency, toBase } from './finance';
import { CATEGORIES, categoryForType, type ParsedTransaction } from './parser';
import { toInputDate } from './format';
import { cleanItemName, ITEM_MAX_LENGTH } from './items';
import type { Pocket, SavingsDirection, Transaction, TxType } from '../types';

/** حقول النموذج كما يكتبها المستخدم (نصوص) */
export interface TransactionFormValues {
  type: TxType;
  amount: string;
  currency: string;
  rate: string;
  toAmount: string;
  toCurrency: string;
  category: string;
  note: string;
  /** تاريخ بصيغة YYYY-MM-DD */
  date: string;
  /** للمصروف: هل يُدفع من المحفظة أو من المدخرات */
  pocket: Pocket;
  /** للمدخرات: إيداع أو سحب. وللتسوية: زيادة أو نقص في الرصيد */
  direction: SavingsDirection;
  /** للمصروف: اسم المخصص، مثل «السيارة». فارغ إن لم يُختر مخصص */
  item: string;
}

/** عملية جاهزة للحفظ */
export interface TransactionInput {
  type: TxType;
  amount: number;
  currency: string;
  rate: number | null;
  toAmount: number | null;
  toCurrency: string | null;
  category: string;
  note: string;
  date: Date;
  pocket: Pocket;
  direction: SavingsDirection;
  item: string | null;
}

export type BuildResult = { ok: true; value: TransactionInput } | { ok: false; error: string };

/** الحقول التي يمكن أن تحمل خطأً، ليُعرض الخطأ بجوارها */
export type TransactionField = 'type' | 'amount' | 'currency' | 'rate' | 'toAmount' | 'toCurrency' | 'item' | 'date';

export interface FieldError {
  field: TransactionField;
  message: string;
}

const TYPES: readonly TxType[] = ['income', 'expense', 'savings', 'exchange', 'adjustment'];

const num = (raw: string): number => (raw.trim() === '' ? NaN : Number(raw));

/** السحب من المدخرات: المبلغ يخرج بالعملة المحفوظة، والمستلم يدخل المحفظة بالليرة */
const isWithdrawValues = (values: TransactionFormValues): boolean =>
  values.type === 'savings' && values.direction === 'withdraw';

/** كل الأخطاء في النموذج دفعة واحدة، بترتيب الحقول، ليظهر كل خطأ بجوار حقله */
export function validateTransaction(values: TransactionFormValues, date: Date | null): FieldError[] {
  const errors: FieldError[] = [];
  if (!TYPES.includes(values.type)) errors.push({ field: 'type', message: 'اختر نوع العملية' });

  const amount = num(values.amount);
  if (!(amount > 0)) errors.push({ field: 'amount', message: 'أدخل مبلغاً أكبر من صفر' });

  const currency = values.currency.trim();
  if (!currency) errors.push({ field: 'currency', message: 'أدخل العملة' });

  const withdraw = isWithdrawValues(values);
  const exchange = values.type === 'exchange';
  const adjustment = values.type === 'adjustment';
  // سعر الصرف لا يُطلب من السحب ولا من التصريف ولا من التسوية: يُحسب من المبالغ أو لا يلزم
  if (currency === USD && !withdraw && !exchange && !adjustment && !(num(values.rate) > 0)) {
    errors.push({ field: 'rate', message: 'أدخل سعر الصرف' });
  }

  if (withdraw) {
    if (!(num(values.toAmount) > 0)) errors.push({ field: 'toAmount', message: 'أدخل المبلغ الذي استلمته بالليرة' });
  } else if (exchange) {
    if (!(num(values.toAmount) > 0)) errors.push({ field: 'toAmount', message: 'أدخل المبلغ الذي استلمته' });
    const toCurrency = values.toCurrency.trim();
    if (!toCurrency) errors.push({ field: 'toCurrency', message: 'أدخل العملة التي استلمتها' });
    else if (toCurrency === currency) errors.push({ field: 'toCurrency', message: 'اختر عملة مختلفة عن عملة ما دفعته' });
  } else if (values.type === 'savings') {
    // الأصل المشترى بالمبلغ (مثل الذهب) فقط. تصريف الليرة والدولار له خانته الخاصة
    const toAmountRaw = values.toAmount.trim();
    const toAmount = toAmountRaw === '' ? null : Number(toAmountRaw);
    const toCurrency = values.toCurrency.trim();
    if (toAmount !== null && !(toAmount >= 0)) errors.push({ field: 'toAmount', message: 'المبلغ المستلم غير صحيح' });
    if (toAmount && toAmount > 0 && !toCurrency) errors.push({ field: 'toCurrency', message: 'أدخل عملة المبلغ المستلم' });
    if (toCurrency && isWalletCurrency(toCurrency)) {
      errors.push({ field: 'toCurrency', message: 'للصرف بين الليرة والدولار استخدم «صرف عملة»' });
    }
  }

  if (values.type === 'expense' && cleanItemName(values.item).length > ITEM_MAX_LENGTH) {
    errors.push({ field: 'item', message: `اسم المخصص لا يزيد على ${ITEM_MAX_LENGTH} حرفاً` });
  }

  if (!date || Number.isNaN(date.getTime())) errors.push({ field: 'date', message: 'اختر التاريخ' });

  return errors;
}

/** يتحقق من النموذج ويعيد العملية الجاهزة، أو رسالة الخطأ الأولى */
export function buildTransaction(values: TransactionFormValues, date: Date | null): BuildResult {
  const [first] = validateTransaction(values, date);
  if (first) return { ok: false, error: first.message };

  const amount = num(values.amount);
  const currency = values.currency.trim();
  const isSavings = values.type === 'savings';
  const exchange = values.type === 'exchange';
  const adjustment = values.type === 'adjustment';
  const withdraw = isWithdrawValues(values);

  let toAmount: number | null = null;
  let toCurrency: string | null = null;
  if (withdraw) {
    toAmount = num(values.toAmount);
    toCurrency = BASE_CURRENCY;
  } else if (exchange) {
    toAmount = num(values.toAmount);
    toCurrency = values.toCurrency.trim();
  } else if (isSavings) {
    const received = values.toAmount.trim() === '' ? null : Number(values.toAmount);
    toAmount = received !== null && received > 0 ? received : null;
    toCurrency = toAmount !== null ? values.toCurrency.trim() || null : null;
  }

  // سعر الصرف: في التصريف يُحسب من المبلغين، وفي السحب من المستلم، وفي الإيداع يُدخله المستخدم
  let rate: number | null = null;
  if (exchange) rate = exchangeRate(amount, currency, toAmount as number, toCurrency as string);
  else if (currency === USD && !adjustment) rate = withdraw ? (toAmount as number) / amount : num(values.rate);

  return {
    ok: true,
    value: {
      type: values.type,
      amount,
      currency,
      rate,
      toAmount,
      toCurrency,
      category: categoryForType(values.type, values.category),
      note: values.note.trim(),
      date: date as Date,
      // التسوية تحفظ مصدرها: تسوية المدخرات لا تنتقل إلى المحفظة عند التعديل
      pocket: values.type === 'expense' || values.type === 'adjustment' ? values.pocket : 'cash',
      direction: isSavings || adjustment ? values.direction : 'deposit',
      item: values.type === 'expense' ? cleanItemName(values.item) || null : null,
    },
  };
}

/** قيمة المبلغ بالليرة السورية بسعر النموذج، وتُعرض كتلميح للمستخدم */
export function baseHint(amount: string, currency: string, rate: string): number | null {
  const a = Number(amount);
  if (!(a > 0)) return null;
  return toBase(a, currency.trim(), Number(rate) || null);
}

/** نموذج فارغ لعملة جديدة من نوع محدد */
export function emptyTransactionValues(type: TxType, fxRate: number, date: Date): TransactionFormValues {
  return {
    type,
    amount: '',
    currency: BASE_CURRENCY,
    rate: String(fxRate),
    toAmount: '',
    toCurrency: '',
    category: CATEGORIES[type][0],
    note: '',
    date: toInputDate(date),
    pocket: 'cash',
    direction: 'deposit',
    item: '',
  };
}

/** نموذج لتعديل عملية موجودة */
export function valuesFromTransaction(tx: Transaction, fxRate: number): TransactionFormValues {
  const withdraw = tx.type === 'savings' && tx.direction === 'withdraw';
  return {
    type: tx.type,
    // في السحب يُعرض المبلغ بعملة المدخرات، والمستلم بالليرة
    amount: String(tx.amount),
    currency: tx.currency,
    rate: tx.rate ? String(tx.rate) : String(fxRate),
    toAmount: tx.toAmount === null ? '' : String(tx.toAmount),
    toCurrency: withdraw ? BASE_CURRENCY : (tx.toCurrency ?? ''),
    category: tx.category,
    note: tx.note,
    date: toInputDate(tx.date),
    pocket: tx.pocket,
    direction: tx.direction,
    item: tx.item ?? '',
  };
}

/** نموذج من جملة منطوقة أو مكتوبة بعد تحليلها */
export function valuesFromParsed(parsed: ParsedTransaction, fxRate: number, date: Date): TransactionFormValues {
  const currency = parsed.currency ?? BASE_CURRENCY;
  return {
    type: parsed.type,
    amount: parsed.amount === null ? '' : String(parsed.amount),
    currency,
    rate: currency === USD ? String(fxRate) : '',
    toAmount: parsed.toAmount === null ? '' : String(parsed.toAmount),
    toCurrency: parsed.toCurrency ?? '',
    category: parsed.category,
    note: parsed.note,
    date: toInputDate(date),
    pocket: 'cash',
    direction: 'deposit',
    item: '',
  };
}
