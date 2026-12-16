// صف عملية: نوعها ووصفها ومبلغها، مع مكافئه بالليرة إن كان بالدولار. ترجمة لـ TransactionRow.tsx
import 'package:flutter/material.dart';

import '../../domain/finance.dart';
import '../../domain/models.dart';
import '../../ui/theme.dart';
import '../../ui/widgets.dart';

class _Meta {
  const _Meta(this.icon, this.color, this.sign);
  final IconData icon;
  final Color color;
  final String sign;
}

const Map<TxType, _Meta> _meta = {
  TxType.income: _Meta(Icons.call_received_rounded, AppColors.income, '+'),
  TxType.expense: _Meta(Icons.call_made_rounded, AppColors.expense, '−'),
  TxType.savings: _Meta(Icons.savings_rounded, AppColors.savings, ''),
  TxType.exchange: _Meta(Icons.swap_horiz_rounded, AppColors.brand200, '−'),
  TxType.adjustment: _Meta(Icons.tune_rounded, AppColors.ink2, ''),
};

/// صف عملية قابل للنقر: يفتح نافذة التعديل
class TransactionRow extends StatelessWidget {
  const TransactionRow({super.key, required this.tx, required this.onTap});

  final Transaction tx;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final meta = _meta[tx.type]!;
    final isTransfer = tx.type == TxType.savings || tx.type == TxType.exchange || tx.type == TxType.adjustment;
    final title = tx.isSalary ? 'راتب الشهر' : (tx.note.isNotEmpty ? tx.note : tx.category);

    final savingsKind = tx.type == TxType.savings
        ? (tx.direction == SavingsDirection.withdraw ? 'سحب من المدخرات' : 'إيداع في المدخرات')
        : null;
    final received = ((tx.type == TxType.exchange) || (tx.type == TxType.savings && tx.direction == SavingsDirection.withdraw)) &&
            (tx.toAmount ?? 0) != 0
        ? 'استلمت ${formatMoney(tx.toAmount!)} ${tx.toCurrency ?? ''}'.trim()
        : null;

    final details = [
      tx.item,
      tx.isDebt ? 'دين' : (isTransfer ? null : tx.category),
      tx.type == TxType.exchange ? 'صرف عملة' : null,
      tx.type == TxType.adjustment
          ? '${tx.pocket == Pocket.savings ? 'المدخرات: ' : ''}${tx.direction == SavingsDirection.withdraw ? 'نقص في الرصيد' : 'زيادة في الرصيد'}'
          : null,
      savingsKind,
      (tx.type == TxType.expense && tx.pocket == Pocket.savings) ? 'من المدخرات' : null,
      received,
    ].where((part) => part != null && part.isNotEmpty).join(' · ');

    final equivalent = tx.currency == usd ? toBase(tx.amount, tx.currency, tx.rate) : null;
    final sign = tx.type == TxType.adjustment ? (tx.direction == SavingsDirection.withdraw ? '−' : '+') : meta.sign;

    return InkWell(
      borderRadius: BorderRadius.circular(16),
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
        child: Row(
          children: [
            Container(
              width: 42,
              height: 42,
              decoration: BoxDecoration(
                color: meta.color.withValues(alpha: 0.15),
                borderRadius: BorderRadius.circular(13),
              ),
              child: Icon(meta.icon, size: 20, color: meta.color),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
                  ),
                  if (details.isNotEmpty)
                    Text(
                      details,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 12, color: AppColors.subtle),
                    ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text.rich(
                  TextSpan(
                    children: [
                      TextSpan(text: '$sign${formatMoney(tx.amount)} '),
                      TextSpan(
                        text: tx.currency,
                        style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w500, color: AppColors.muted),
                      ),
                    ],
                    style: TextStyle(fontWeight: FontWeight.w700, color: meta.color == AppColors.ink2 ? AppColors.ink2 : meta.color),
                  ),
                  textDirection: TextDirection.ltr,
                  maxLines: 1,
                ),
                if (equivalent != null)
                  MoneyText(
                    value: equivalent,
                    currency: baseCurrency,
                    style: const TextStyle(fontSize: 12, color: AppColors.subtle),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
