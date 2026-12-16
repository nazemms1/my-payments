// مركز النوافذ المنبثقة: الصفحات تطلب نافذة بالاسم، وهذا المزوّد يعرضها ويضمن أنها تبدأ نظيفة كل مرة
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Debt, Transaction, TxType } from '../../types';
import type { DebtView } from '../../lib/view';
import { TransactionSheet } from '../transactions/TransactionSheet';
import { VoiceSheet } from '../voice/VoiceSheet';
import { SalarySheet } from '../salary/SalarySheet';
import { DebtSheet } from '../debts/DebtSheet';
import { SettleSheet } from '../debts/SettleSheet';
import { PaymentSheet } from '../debts/PaymentSheet';

type ActiveSheet =
  | { id: number; kind: 'transaction'; editing: Transaction | null; initialType: TxType | null; initialItem: string | null }
  | { id: number; kind: 'voice' }
  | { id: number; kind: 'salary'; editing: Transaction | null }
  | { id: number; kind: 'debt'; editing: Debt | null }
  | { id: number; kind: 'settle'; debt: DebtView }
  | { id: number; kind: 'payment'; payment: Transaction };

interface SheetsValue {
  /** initialItem: يبدأ عملية جديدة داخل مخصص موجود، مثل «السيارة» */
  openTransaction: (editing?: Transaction | null, initialType?: TxType | null, initialItem?: string | null) => void;
  openVoice: () => void;
  openSalary: (editing?: Transaction | null) => void;
  openDebt: (editing?: Debt | null) => void;
  openSettle: (debt: DebtView) => void;
  /** سداد موجود على دين: يُعرض مصدره ويُغيَّر إن لزم */
  openPayment: (payment: Transaction) => void;
}

const SheetsContext = createContext<SheetsValue | null>(null);

export function SheetsProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<ActiveSheet | null>(null);
  const counter = useRef(0);

  const open = useCallback((sheet: DistributiveOmit<ActiveSheet, 'id'>) => {
    counter.current += 1;
    setActive({ ...sheet, id: counter.current } as ActiveSheet);
  }, []);

  const close = useCallback(() => setActive(null), []);

  const value = useMemo<SheetsValue>(
    () => ({
      openTransaction: (editing = null, initialType = null, initialItem = null) =>
        open({ kind: 'transaction', editing, initialType, initialItem }),
      openVoice: () => open({ kind: 'voice' }),
      openSalary: (editing = null) => open({ kind: 'salary', editing }),
      openDebt: (editing = null) => open({ kind: 'debt', editing }),
      openSettle: (debt) => open({ kind: 'settle', debt }),
      openPayment: (payment) => open({ kind: 'payment', payment }),
    }),
    [open],
  );

  return (
    <SheetsContext.Provider value={value}>
      {children}
      {active?.kind === 'transaction' ? (
        <TransactionSheet
          key={active.id}
          editing={active.editing}
          initialType={active.initialType}
          initialItem={active.initialItem}
          onClose={close}
        />
      ) : null}
      {active?.kind === 'voice' ? <VoiceSheet key={active.id} onClose={close} /> : null}
      {active?.kind === 'salary' ? <SalarySheet key={active.id} editing={active.editing} onClose={close} /> : null}
      {active?.kind === 'debt' ? <DebtSheet key={active.id} editing={active.editing} onClose={close} /> : null}
      {active?.kind === 'settle' ? <SettleSheet key={active.id} debt={active.debt} onClose={close} /> : null}
      {active?.kind === 'payment' ? <PaymentSheet key={active.id} payment={active.payment} onClose={close} /> : null}
    </SheetsContext.Provider>
  );
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

export function useSheets(): SheetsValue {
  const value = useContext(SheetsContext);
  if (!value) throw new Error('useSheets يجب أن يُستخدم داخل SheetsProvider');
  return value;
}
