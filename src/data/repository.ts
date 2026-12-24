// عمليات الكتابة إلى Firestore. كل دالة تأخذ معرّف المستخدم وتعمل على مساره وحده
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { BASE_CURRENCY, cashEntryAction, USD } from '../lib/finance';
import type { ReminderSettings } from '../lib/reminder';
import type { TransactionInput } from '../lib/transactionForm';
import type { Debt, DebtDirection, PlanSettings, Pocket, Transaction } from '../types';

const txCol = (uid: string) => collection(db, 'users', uid, 'transactions');
const debtCol = (uid: string) => collection(db, 'users', uid, 'debts');
const planRef = (uid: string) => doc(db, 'users', uid, 'settings', 'plan');
const reminderRef = (uid: string) => doc(db, 'users', uid, 'settings', 'reminder');

/** حقول العملية كما تُكتب في المستند */
function transactionFields(input: TransactionInput) {
  return {
    type: input.type,
    amount: input.amount,
    currency: input.currency,
    rate: input.currency === USD ? input.rate : null,
    toAmount: input.toAmount,
    toCurrency: input.toCurrency,
    category: input.category,
    note: input.note,
    date: Timestamp.fromDate(input.date),
    pocket: input.pocket,
    direction: input.direction,
    item: input.item,
  };
}

export async function createTransaction(uid: string, input: TransactionInput): Promise<void> {
  await addDoc(txCol(uid), { ...transactionFields(input), createdAt: serverTimestamp() });
}

export async function updateTransaction(uid: string, id: string, input: TransactionInput): Promise<void> {
  await updateDoc(doc(txCol(uid), id), transactionFields(input));
}

/** يحفظ مجموعة عمليات دفعة واحدة، فإما تُحفظ كلها أو لا شيء */
export async function createTransactions(uid: string, inputs: TransactionInput[]): Promise<void> {
  const batch = writeBatch(db);
  for (const input of inputs) {
    batch.set(doc(txCol(uid)), { ...transactionFields(input), createdAt: serverTimestamp() });
  }
  await batch.commit();
}

export async function deleteTransaction(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(txCol(uid), id));
}

// ---------- الراتب ----------

export interface SalaryInput {
  usd: number;
  /** سعر القبض الفعلي لهذا الراتب، يُدخله المستخدم في كل مرة */
  rate: number;
  date: Date;
}

export async function saveSalary(uid: string, input: SalaryInput, editingId: string | null): Promise<void> {
  const payload = {
    type: 'income',
    amount: Math.round(input.usd * input.rate * 100) / 100,
    currency: BASE_CURRENCY,
    rate: input.rate,
    salaryUsd: input.usd,
    toAmount: null,
    toCurrency: null,
    category: 'راتب',
    note: `راتب ${input.usd} دولار بسعر ${input.rate}`,
    date: Timestamp.fromDate(input.date),
    isSalary: true,
  };
  if (editingId) {
    await updateDoc(doc(txCol(uid), editingId), payload);
  } else {
    await addDoc(txCol(uid), { ...payload, createdAt: serverTimestamp() });
  }
}

// ---------- الديون ----------

export interface DebtInput {
  direction: DebtDirection;
  person: string;
  amount: number;
  currency: string;
  dueDate: Date | null;
  note: string;
}

/** نص الحركة النقدية المرتبطة بالدين */
export const debtCashNote = (direction: DebtDirection, person: string): string =>
  direction === 'lent' ? `إقراض: ${person}` : `اقتراض من: ${person}`;

function debtFields(input: DebtInput) {
  return {
    direction: input.direction,
    person: input.person,
    amount: input.amount,
    currency: input.currency,
    // الدين يبقى بعملته، ولا يُحفظ معه سعر صرف
    rate: null,
    dueDate: input.dueDate ? Timestamp.fromDate(input.dueDate) : null,
    note: input.note,
  };
}

/** الحركة النقدية للدين: مصروف عند الإقراض، ودخل عند الاقتراض */
function cashFields(input: DebtInput, debtId: string) {
  return {
    type: input.direction === 'lent' ? 'expense' : 'income',
    amount: input.amount,
    currency: input.currency,
    rate: null,
    toAmount: null,
    toCurrency: null,
    category: 'أخرى',
    note: debtCashNote(input.direction, input.person),
    date: Timestamp.now(),
    isDebt: true,
    debtId,
    debtRole: 'open',
  };
}

export async function createDebt(uid: string, input: DebtInput, moveCash: boolean): Promise<void> {
  const debtRef = doc(debtCol(uid));
  const batch = writeBatch(db);
  batch.set(debtRef, { ...debtFields(input), createdAt: serverTimestamp() });
  if (moveCash) {
    batch.set(doc(txCol(uid)), { ...cashFields(input, debtRef.id), createdAt: serverTimestamp() });
  }
  await batch.commit();
}

/** تعديل الدين مع إضافة الحركة النقدية أو تعديلها أو حذفها حسب الخيار */
export async function updateDebt(
  uid: string,
  id: string,
  input: DebtInput,
  moveCash: boolean,
  openCash: Transaction | null,
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(debtCol(uid), id), debtFields(input));
  const action = cashEntryAction(Boolean(openCash), moveCash);
  if (action === 'update' && openCash) {
    // نحدّث الحقول الظاهرة فقط، فيبقى تاريخ الحركة الأصلي كما هو
    const cash = cashFields(input, id);
    batch.update(doc(txCol(uid), openCash.id), {
      type: cash.type,
      amount: cash.amount,
      currency: cash.currency,
      rate: cash.rate,
      note: cash.note,
    });
  } else if (action === 'create') {
    batch.set(doc(txCol(uid)), { ...cashFields(input, id), createdAt: serverTimestamp() });
  } else if (action === 'delete' && openCash) {
    batch.delete(doc(txCol(uid), openCash.id));
  }
  await batch.commit();
}

/** يحذف الدين وكل حركاته المرتبطة به من المحفظة */
export async function deleteDebt(uid: string, id: string, linkedTxIds: string[]): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(debtCol(uid), id));
  for (const txId of linkedTxIds) batch.delete(doc(txCol(uid), txId));
  await batch.commit();
}

export interface PaymentInput {
  debt: Debt;
  amount: number;
  date: Date;
  /** مصدر المال عند السداد لدين عليك: المحفظة أو المدخرات */
  pocket?: Pocket;
}

/** تسجيل سداد على دين: مقبوض عند الإقراض، ومدفوع عند الاقتراض */
export async function recordPayment(uid: string, input: PaymentInput): Promise<void> {
  const { debt } = input;
  const lent = debt.direction === 'lent';
  await addDoc(txCol(uid), {
    type: lent ? 'income' : 'expense',
    amount: input.amount,
    currency: debt.currency,
    rate: null,
    toAmount: null,
    toCurrency: null,
    category: 'أخرى',
    note: lent ? `سداد من: ${debt.person}` : `سداد إلى: ${debt.person}`,
    date: Timestamp.fromDate(input.date),
    isDebt: true,
    debtId: debt.id,
    debtRole: 'pay',
    pocket: lent ? 'cash' : (input.pocket ?? 'cash'),
    direction: 'deposit',
    createdAt: serverTimestamp(),
  });
}

/**
 * تغيير مصدر سداد دين عليك: من المحفظة أو من المدخرات. لا يُعدَّل شيء غير المصدر،
 * فالمبلغ والتاريخ والدين يبقون كما هم، ويتحوّل أثر الحركة بين المحفظة والمدخرات.
 */
export async function setPaymentSource(uid: string, id: string, pocket: Pocket): Promise<void> {
  await updateDoc(doc(txCol(uid), id), { pocket });
}

// ---------- الإعدادات ----------

export async function savePlanSettings(uid: string, settings: PlanSettings): Promise<void> {
  await setDoc(
    planRef(uid),
    {
      salaryUsd: settings.salaryUsd,
      fxRate: settings.fxRate,
      fxDate: settings.fxDate,
      reserve: settings.reserve,
      pct: settings.pct ?? {},
    },
    { merge: true },
  );
}

// ---------- التذكير اليومي ----------

/** تفضيل التذكير المشترك مع تطبيق الموبايل، أو null إن لم يُنشأ بعد */
export async function loadReminder(uid: string): Promise<DocumentData | null> {
  const snap = await getDoc(reminderRef(uid));
  return snap.exists() ? snap.data() : null;
}

export async function saveReminder(uid: string, { enabled, hour, minute }: ReminderSettings): Promise<void> {
  await setDoc(reminderRef(uid), { enabled, hour, minute, updatedAt: serverTimestamp() }, { merge: true });
}
