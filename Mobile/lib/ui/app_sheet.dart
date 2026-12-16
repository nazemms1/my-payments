// النافذة السفلية الموحدة: مقبض وعنوان وزر إغلاق، والجسم يملأ الارتفاع الباقي.
// تُفتح فوق الجذر، لذلك يُمرَّر المخزن المالي صراحةً لأن شجرة Provider لا تصل إليها.
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../state/finance_store.dart';
import 'theme.dart';

Future<T?> showAppSheet<T>(
  BuildContext context, {
  required FinanceStore store,
  required String title,
  required Widget Function(BuildContext sheetContext) builder,
  bool dismissible = true,
}) {
  return showModalBottomSheet<T>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: AppColors.sheetBackground,
    isDismissible: dismissible,
    enableDrag: dismissible,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
    builder: (sheetContext) {
      final media = MediaQuery.of(sheetContext);
      return ChangeNotifierProvider<FinanceStore>.value(
        value: store,
        child: Padding(
          padding: EdgeInsets.only(bottom: media.viewInsets.bottom),
          child: SizedBox(
            height: media.size.height * 0.92,
            child: Column(
              children: [
                const SizedBox(height: 10),
                Container(
                  width: 44,
                  height: 5,
                  decoration: BoxDecoration(color: Colors.white24, borderRadius: BorderRadius.circular(999)),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(20, 12, 8, 4),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(title, style: const TextStyle(fontSize: 19, fontWeight: FontWeight.w800)),
                      ),
                      IconButton(
                        tooltip: 'إغلاق',
                        onPressed: () => Navigator.of(sheetContext).pop(),
                        icon: const Icon(Icons.close_rounded, color: AppColors.ink2),
                      ),
                    ],
                  ),
                ),
                Expanded(child: builder(sheetContext)),
              ],
            ),
          ),
        ),
      );
    },
  );
}

/// تخطيط داخل النافذة: جسم قابل للتمرير وتذييل ثابت أسفلها
class SheetScaffold extends StatelessWidget {
  const SheetScaffold({super.key, required this.body, this.footer});

  final Widget body;
  final Widget? footer;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Expanded(
          child: SingleChildScrollView(
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            padding: const EdgeInsets.fromLTRB(20, 6, 20, 16),
            child: body,
          ),
        ),
        if (footer != null)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 14),
            decoration: BoxDecoration(
              color: AppColors.sheetBackground,
              border: Border(top: BorderSide(color: Colors.white.withValues(alpha: 0.08))),
            ),
            child: footer,
          ),
      ],
    );
  }
}
