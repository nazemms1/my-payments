// شريط الشهر: يتنقل بين الأشهر. ترجمة لـ src/components/layout/MonthBar.tsx
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../state/finance_store.dart';
import '../../ui/theme.dart';
import 'format.dart';

class MonthBar extends StatelessWidget {
  const MonthBar({super.key});

  @override
  Widget build(BuildContext context) {
    final store = context.watch<FinanceStore>();
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.06),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: Colors.white.withValues(alpha: 0.12)),
      ),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          // في الواجهة العربية (RTL) الشهر السابق يقع على اليمين
          IconButton(
            tooltip: 'الشهر السابق',
            onPressed: () => store.stepMonth(-1),
            icon: const Icon(Icons.chevron_right_rounded, color: AppColors.ink2),
          ),
          Expanded(
            child: Text(
              monthLabel(store.month),
              textAlign: TextAlign.center,
              style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
            ),
          ),
          IconButton(
            tooltip: 'الشهر التالي',
            onPressed: () => store.stepMonth(1),
            icon: const Icon(Icons.chevron_left_rounded, color: AppColors.ink2),
          ),
        ],
      ),
    );
  }
}
