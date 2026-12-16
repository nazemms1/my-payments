// تحويل مستندات Firestore إلى أنواع التطبيق، مع قيم افتراضية آمنة للمستندات القديمة
import { Timestamp, type DocumentData } from 'firebase/firestore';
import { BASE_CURRENCY, isWalletCurrency } from '../lib/finance';
import type { Debt, DebtDirection, DebtRole, PlanSettings, Pocket, SavingsDirection, Transaction, TxType } from '../types';

function toDate(value: unknown): Date {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return new Date();
}

const numOrNull = (value: unknown): number | null =>
  value === null || value === undefined || value === '' ? null : Number(value);

const textOrNull = (value: unknown): string | null => (typeof value === 'string' && value ? value : null);

const TX_TYPES: readonly TxType[] = ['income', 'expense', 'savings', 'exchange', 'adjustment'];

export function toTransaction(id: string, data: DocumentData): Transaction {
  const storedType: TxType = TX_TYPES.includes(data.type) ? data.type : 'expense';
  const debtRole: DebtRole | null = data.debtRole === 'open' || data.debtRole === 'pay' ? data.debtRole : null;
  // المستندات القديمة لا تحمل المصدر ولا الاتجاه: تُعدّ من المحفظة وإيداعاً
  const pocket: Pocket = data.pocket === 'savings' ? 'savings' : 'cash';
  const direction: SavingsDirection = data.direction === 'withdraw' ? 'withdraw' : 'deposit';
  const currency = textOrNull(data.currency) ?? BASE_CURRENCY;
  const toCurrency = textOrNull(data.toCurrency);
  // الإيداع الذي حُفظ مع عملة مستلمة من المحفظة (ليرة أو دولار) كان في الواقع تصريفاً،
  // فيُعامل كتصريف حتى يصل المبلغ المستلم إلى محفظته لا إلى المدخرات
  const isLegacyExchange =
    storedType === 'savings' &&
    direction === 'deposit' &&
    toCurrency !== null &&
    toCurrency !== currency &&
    isWalletCurrency(toCurrency);
  const type: TxType = isLegacyExchange ? 'exchange' : storedType;
  return {
    id,
    type,
    amount: Number(data.amount) || 0,
    currency,
    rate: numOrNull(data.rate),
    toAmount: numOrNull(data.toAmount),
    toCurrency,
    category: textOrNull(data.category) ?? 'أخرى',
    note: typeof data.note === 'string' ? data.note : '',
    date: toDate(data.date),
    isDebt: Boolean(data.isDebt),
    debtId: textOrNull(data.debtId),
    debtRole,
    isSalary: Boolean(data.isSalary),
    salaryUsd: numOrNull(data.salaryUsd),
    pocket,
    direction,
    item: textOrNull(data.item),
  };
}

export function toDebt(id: string, data: DocumentData): Debt {
  const direction: DebtDirection = data.direction === 'borrowed' ? 'borrowed' : 'lent';
  return {
    id,
    direction,
    person: typeof data.person === 'string' ? data.person : '',
    amount: Number(data.amount) || 0,
    currency: textOrNull(data.currency) ?? BASE_CURRENCY,
    rate: numOrNull(data.rate),
    dueDate: data.dueDate ? toDate(data.dueDate) : null,
    note: typeof data.note === 'string' ? data.note : '',
  };
}

export function toPlanSettings(data: DocumentData): PlanSettings {
  return {
    salaryUsd: Number(data.salaryUsd) || 0,
    fxRate: Number(data.fxRate) || 0,
    fxDate: textOrNull(data.fxDate) ?? '',
    reserve: Number(data.reserve) || 0,
    pct: data.pct && typeof data.pct === 'object' ? (data.pct as Record<string, number>) : null,
  };
}

/** الحد الأدنى للرصيد من الإعدادات القديمة (settings/limits) للتوافق مع الحسابات السابقة */
export function legacyReserveOf(limits: DocumentData | undefined): number {
  const block = limits?.limits?.[BASE_CURRENCY];
  return Number(block?.reserve) || 0;
}
