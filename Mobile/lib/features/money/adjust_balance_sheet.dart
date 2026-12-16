// تعديل الرصيد: تُدخل ما تملكه فعلاً في المحفظة وفي المدخرات، فيُسجَّل الفرق تسوية. ترجمة لـ AdjustBalanceSheet.tsx
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../domain/finance.dart';
import '../../domain/models.dart';
import '../../domain/transaction_form.dart';
import '../../state/finance_store.dart';
import '../../ui/app_sheet.dart';
import '../../ui/theme.dart';
import '../../ui/widgets.dart';
import '../common/format.dart';

double _round2(double value) => (value * 100).roundToDouble() / 100;

String _plainNumber(double n) => n == n.roundToDouble() ? n.toInt().toString() : n.toString();

/// مبلغ يدخله المستخدم: صفر أو أكثر، وإلا null
double? _parseAmount(String text) {
  final trimmed = text.trim();
  if (trimmed.isEmpty) return null;
  final value = double.tryParse(trimmed);
  return (value != null && value.isFinite && value >= 0) ? value : null;
}

String _hintFor(AdjustmentDiff? diff, double? actual, String currency) {
  if (actual == null) return 'أدخل مبلغاً صحيحاً (صفر أو أكثر)';
  if (diff == null) return 'مطابق للمسجَّل، لا فرق';
  final label = diff.direction == SavingsDirection.deposit ? 'زيادة' : 'نقص';
  return '$label ${formatMoney(diff.amount)} $currency ستُسجَّل تسوية';
}

/// نافذة ضبط الرصيد لعملة واحدة
Future<void> openAdjustBalanceSheet(
  BuildContext context, {
  required FinanceStore store,
  required String currency,
  required double recordedCash,
  required double recordedSavings,
}) {
  return showAppSheet<void>(
    context,
    store: store,
    title: 'تعديل رصيد $currency',
    builder: (_) => _AdjustBalanceBody(
      currency: currency,
      recordedCash: recordedCash,
      recordedSavings: recordedSavings,
    ),
  );
}

class _AdjustBalanceBody extends StatefulWidget {
  const _AdjustBalanceBody({
    required this.currency,
    required this.recordedCash,
    required this.recordedSavings,
  });

  final String currency;

  /// رصيد المحفظة المسجَّل في التطبيق الآن بهذه العملة
  final double recordedCash;

  /// رصيد المدخرات المسجَّل في التطبيق الآن بهذه العملة
  final double recordedSavings;

  @override
  State<_AdjustBalanceBody> createState() => _AdjustBalanceBodyState();
}

class _AdjustBalanceBodyState extends State<_AdjustBalanceBody> {
  late final _cash = TextEditingController(text: _plainNumber(_round2(widget.recordedCash)));
  late final _savings = TextEditingController(text: _plainNumber(_round2(widget.recordedSavings)));
  final _note = TextEditingController();
  DateTime _date = DateTime.now();
  bool _busy = false;

  @override
  void dispose() {
    _cash.dispose();
    _savings.dispose();
    _note.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
      locale: const Locale('ar'),
    );
    if (picked != null) setState(() => _date = DateTime(picked.year, picked.month, picked.day, 12));
  }

  Future<void> _save({
    required AdjustmentDiff? cashDiff,
    required AdjustmentDiff? savingsDiff,
  }) async {
    final store = context.read<FinanceStore>();
    final note = _note.text.trim();

    final inputs = <TransactionInput>[];
    TransactionInput line(Pocket pocket, AdjustmentDiff diff, String defaultNote) => TransactionInput(
          type: TxType.adjustment,
          amount: diff.amount,
          currency: widget.currency,
          rate: null,
          toAmount: null,
          toCurrency: null,
          category: 'تسوية الرصيد',
          note: note.isNotEmpty ? note : defaultNote,
          date: _date,
          pocket: pocket,
          direction: diff.direction,
          item: null,
        );
    if (cashDiff != null) {
      inputs.add(line(Pocket.cash, cashDiff, 'تسوية حسب ما أملكه فعلاً في المحفظة'));
    }
    if (savingsDiff != null) {
      inputs.add(line(Pocket.savings, savingsDiff, 'تسوية حسب ما أملكه فعلاً في المدخرات'));
    }

    setState(() => _busy = true);
    try {
      // تُحفظ التسويات دفعة واحدة، فإما تُحفظ كلها أو لا شيء
      await store.repo.createTransactions(store.uid, inputs);
      if (!mounted) return;
      showToast(context, 'تمت تسوية الرصيد ✓');
      Navigator.of(context).pop();
    } catch (_) {
      if (!mounted) return;
      showToast(context, 'تعذّر الحفظ. تحقق من الاتصال وحاول مجدداً.', error: true);
      setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final cashActual = _parseAmount(_cash.text);
    final savingsActual = _parseAmount(_savings.text);
    final valid = cashActual != null && savingsActual != null;
    final cashDiff = cashActual != null ? adjustmentFor(widget.recordedCash, cashActual) : null;
    final savingsDiff = savingsActual != null ? adjustmentFor(widget.recordedSavings, savingsActual) : null;
    final changed = cashDiff != null || savingsDiff != null;
    final currency = widget.currency;

    return SheetScaffold(
      footer: PillButton(
        label: _busy ? 'جارٍ الحفظ…' : 'حفظ التسوية',
        block: true,
        onPressed: (_busy || !valid || !changed) ? null : () => _save(cashDiff: cashDiff, savingsDiff: savingsDiff),
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Colors.black.withValues(alpha: 0.15),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: Colors.white.withValues(alpha: 0.1)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(children: [
                  const Text('المسجَّل في المحفظة: ', style: TextStyle(fontSize: 13, color: AppColors.subtle)),
                  MoneyText(value: widget.recordedCash, currency: currency,
                      style: const TextStyle(fontSize: 13, color: AppColors.ink2)),
                ]),
                const SizedBox(height: 4),
                Row(children: [
                  const Text('المسجَّل في المدخرات: ', style: TextStyle(fontSize: 13, color: AppColors.subtle)),
                  MoneyText(value: widget.recordedSavings, currency: currency,
                      style: const TextStyle(fontSize: 13, color: AppColors.savings)),
                ]),
                const SizedBox(height: 10),
                const Text(
                  'أدخل ما تملكه فعلاً في كل منهما، حتى لو كان مالاً في البيت لم تسجّله. الفرق يُسجَّل تسوية، ولا يُحسب دخلاً ولا مصروفاً، ولا يمسّ الجهة الأخرى.',
                  style: TextStyle(fontSize: 12, height: 1.6, color: AppColors.subtle),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          LabeledField(
            label: 'في المحفظة الآن ($currency)',
            hint: Text(_hintFor(cashDiff, cashActual, currency),
                style: const TextStyle(fontSize: 12, color: AppColors.subtle)),
            child: _AmountInput(controller: _cash, onChanged: () => setState(() {})),
          ),
          const SizedBox(height: 14),
          LabeledField(
            label: 'في المدخرات الآن ($currency)',
            hint: Text(_hintFor(savingsDiff, savingsActual, currency),
                style: const TextStyle(fontSize: 12, color: AppColors.subtle)),
            child: _AmountInput(controller: _savings, onChanged: () => setState(() {})),
          ),
          const SizedBox(height: 14),
          LabeledField(
            label: 'تاريخ التسوية',
            child: InkWell(
              onTap: _pickDate,
              borderRadius: BorderRadius.circular(14),
              child: InputDecorator(
                decoration: fieldDecoration(),
                child: Text(toInputDate(_date), textDirection: TextDirection.ltr),
              ),
            ),
          ),
          const SizedBox(height: 14),
          LabeledField(
            label: 'ملاحظة (اختياري)',
            child: TextField(
              controller: _note,
              decoration: fieldDecoration(hint: 'مثال: مبلغ محفوظ في البيت'),
            ),
          ),
        ],
      ),
    );
  }
}

class _AmountInput extends StatelessWidget {
  const _AmountInput({required this.controller, required this.onChanged});

  final TextEditingController controller;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: controller,
      keyboardType: const TextInputType.numberWithOptions(decimal: true),
      style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700),
      decoration: fieldDecoration(),
      onChanged: (_) => onChanged(),
    );
  }
}
