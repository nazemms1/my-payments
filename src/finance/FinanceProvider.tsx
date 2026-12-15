// مزوّد البيانات المالية: يشترك في مستندات المستخدم، ويحتفظ بالشهر المعروض، ويحسب العرض المشتق
import { collection, doc, onSnapshot, orderBy, query } from 'firebase/firestore';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { db } from '../config/firebase';
import { legacyReserveOf, toDebt, toPlanSettings, toTransaction } from '../data/converters';
import { dataErrorMessage } from '../lib/errors';
import { monthKeyOf, shiftMonth } from '../lib/finance';
import { selectFinanceView, type FinanceView } from '../lib/view';
import type { Debt, PlanSettings, Transaction } from '../types';

interface FinanceValue {
  uid: string;
  /** الشهر المعروض بصيغة YYYY-MM */
  month: string;
  setMonth: (key: string) => void;
  stepMonth: (delta: number) => void;
  transactions: Transaction[];
  debts: Debt[];
  plan: PlanSettings | null;
  view: FinanceView;
  loading: boolean;
  error: string | null;
}

const FinanceContext = createContext<FinanceValue | null>(null);

interface Loaded {
  transactions: boolean;
  debts: boolean;
  plan: boolean;
  limits: boolean;
}

export function FinanceProvider({ uid, children }: { uid: string; children: ReactNode }) {
  const [month, setMonth] = useState(() => monthKeyOf(new Date()));
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [plan, setPlan] = useState<PlanSettings | null>(null);
  const [legacyReserve, setLegacyReserve] = useState(0);
  const [loaded, setLoaded] = useState<Loaded>({ transactions: false, debts: false, plan: false, limits: false });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const mark = (key: keyof Loaded) => setLoaded((prev) => ({ ...prev, [key]: true }));
    // عند رفض القراءة نعرض الخطأ ونكمل بقيم فارغة، بدلاً من بقاء الشاشة في وضع التحميل
    const fail = (key: keyof Loaded) => (err: Error) => {
      setError(dataErrorMessage(err));
      mark(key);
    };

    const unsubscribers = [
      onSnapshot(
        query(collection(db, 'users', uid, 'transactions'), orderBy('date', 'desc')),
        (snap) => {
          setTransactions(snap.docs.map((d) => toTransaction(d.id, d.data())));
          mark('transactions');
        },
        fail('transactions'),
      ),
      onSnapshot(
        collection(db, 'users', uid, 'debts'),
        (snap) => {
          setDebts(snap.docs.map((d) => toDebt(d.id, d.data())));
          mark('debts');
        },
        fail('debts'),
      ),
      onSnapshot(
        doc(db, 'users', uid, 'settings', 'plan'),
        (snap) => {
          setPlan(snap.exists() ? toPlanSettings(snap.data()) : null);
          mark('plan');
        },
        fail('plan'),
      ),
      // الإعدادات القديمة تُقرأ للتوافق فقط، لاستخراج الحد الأدنى للرصيد
      onSnapshot(
        doc(db, 'users', uid, 'settings', 'limits'),
        (snap) => {
          setLegacyReserve(snap.exists() ? legacyReserveOf(snap.data()) : 0);
          mark('limits');
        },
        fail('limits'),
      ),
    ];
    return () => unsubscribers.forEach((off) => off());
  }, [uid]);

  const loading = !(loaded.transactions && loaded.debts && loaded.plan && loaded.limits);

  const view = useMemo(
    () =>
      selectFinanceView({
        transactions,
        debts,
        plan,
        legacyReserve,
        month,
        today: new Date(),
      }),
    [transactions, debts, plan, legacyReserve, month],
  );

  const stepMonth = useCallback((delta: number) => setMonth((key) => shiftMonth(key, delta)), []);

  const value = useMemo<FinanceValue>(
    () => ({ uid, month, setMonth, stepMonth, transactions, debts, plan, view, loading, error }),
    [uid, month, stepMonth, transactions, debts, plan, view, loading, error],
  );

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance(): FinanceValue {
  const value = useContext(FinanceContext);
  if (!value) throw new Error('useFinance يجب أن يُستخدم داخل FinanceProvider');
  return value;
}
