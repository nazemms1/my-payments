import { useCallback } from 'react';
import { useFinance } from '../../finance/FinanceProvider';
import type { Transaction } from '../../types';
import { useSheets } from './SheetsProvider';

/**
 * يفتح العملية في النافذة المناسبة لها: راتب الشهر، أو الدين الذي تنتمي إليه الحركة،
 * أو نافذة العملية العادية. هكذا لا تُعدَّل حركة دين من خارج نافذة الدين فيختلّ الحساب.
 */
export function useOpenEntry(): (tx: Transaction) => void {
  const sheets = useSheets();
  const { debts } = useFinance();

  return useCallback(
    (tx: Transaction) => {
      if (tx.isSalary) {
        sheets.openSalary(tx);
        return;
      }
      // سداد الدين يُفتح بتفاصيله ومصدره، لا بنافذة الدين نفسها
      if (tx.isDebt && tx.debtRole === 'pay') {
        sheets.openPayment(tx);
        return;
      }
      if (tx.isDebt && tx.debtId) {
        const debt = debts.find((d) => d.id === tx.debtId);
        if (debt) {
          sheets.openDebt(debt);
          return;
        }
      }
      sheets.openTransaction(tx);
    },
    [sheets, debts],
  );
}
