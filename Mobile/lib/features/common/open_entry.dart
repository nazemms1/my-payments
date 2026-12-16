// يفتح العملية في النافذة المناسبة لها، مطابق لـ useOpenEntry.ts في نسخة الويب:
// راتب الشهر، أو سداد دين، أو الدين الذي تنتمي إليه الحركة، أو نافذة العملية العادية.
import 'package:flutter/material.dart';

import '../../domain/models.dart';
import '../../state/finance_store.dart';
import '../debts/debt_sheet.dart';
import '../debts/debts_page.dart';
import '../salary/salary_sheet.dart';
import '../transactions/transaction_sheet.dart';

Future<void> openEntry(BuildContext context, FinanceStore store, Transaction tx) {
  if (tx.isSalary) {
    return openSalarySheet(context, store: store, recorded: tx);
  }
  // سداد الدين يُفتح بتفاصيله ومصدره، لا بنافذة الدين نفسها
  if (tx.isDebt && tx.debtRole == DebtRole.pay) {
    return openPaymentSheet(context, store: store, payment: tx);
  }
  if (tx.isDebt && tx.debtId != null) {
    final matches = store.debts.where((d) => d.id == tx.debtId).toList();
    if (matches.isNotEmpty) {
      return openDebtSheet(context, store: store, editing: matches.first);
    }
  }
  return openTransactionSheet(context, store: store, editing: tx);
}
