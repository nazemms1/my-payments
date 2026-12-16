// تسجيل راتب الشهر: الراتب بالدولار، وسعر القبض الفعلي الذي تستلمه به. ترجمة لـ SalarySheet.tsx.
// سعر الإعدادات تقديري فقط، ولا يُعتمد إلا إن لم تسجّل الراتب بعد.
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../domain/finance.dart';
import '../../domain/models.dart';
import '../../state/finance_store.dart';
import '../../ui/app_sheet.dart';
import '../../ui/theme.dart';
import '../../ui/widgets.dart';
import '../common/format.dart';

/// نافذة الراتب. إن مُرِّر [recorded] فهي تعديل لراتب الشهر المسجَّل، وإلا فهي تسجيل جديد
Future<void> openSalarySheet(BuildContext context, {required FinanceStore store, Transaction? recorded}) {
  return showAppSheet<void>(
    context,
    store: store,
    title: recorded != null ? 'تعديل راتب الشهر' : 'تسجيل راتب الشهر',
    builder: (_) => _SalaryBody(recorded: recorded),
  );
}

class _SalaryBody extends StatefulWidget {
  const _SalaryBody({required this.recorded});

  final Transaction? recorded;

  @override
  State<_SalaryBody> createState() => _SalaryBodyState();
}

class _SalaryBodyState extends State<_SalaryBody> {
  late final TextEditingController _usd;
  late final TextEditingController _rate;
  late DateTime _date;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    final store = context.read<FinanceStore>();
    final view = store.view;
    final editing = widget.recorded;

    // آخر سعر قبض فعلي سُجّل، ليكون الاقتراح الأولي أقرب للواقع من سعر الموقع
    final lastRate = _lastRate(store.transactions, editing?.id);

    final usdValue = editing?.salaryUsd ?? (view.settings.salaryUsd > 0 ? view.settings.salaryUsd : null);
    _usd = TextEditingController(text: usdValue != null ? _plain(usdValue) : '');
    final rateValue = editing?.rate ?? lastRate ?? view.settings.fxRate;
    _rate = TextEditingController(text: _plain(rateValue));
    _date = editing != null ? editing.date : defaultDateFor(store.month);
  }

  @override
  void dispose() {
    _usd.dispose();
    _rate.dispose();
    super.dispose();
  }

  static String _plain(double v) => v == v.roundToDouble() ? v.toInt().toString() : v.toString();

  static double? _lastRate(List<Transaction> txs, String? excludeId) {
    for (final t in txs) {
      final rate = t.rate;
      if (t.isSalary && rate != null && rate > 0 && t.id != excludeId) return rate;
    }
    return null;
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

  void _toast(String message, {bool error = false}) => showToast(context, message, error: error);

  Future<void> _save() async {
    final store = context.read<FinanceStore>();
    final usd = double.tryParse(_usd.text.trim()) ?? 0;
    final rate = double.tryParse(_rate.text.trim()) ?? 0;
    if (!(usd > 0)) return _toast('أدخل الراتب بالدولار', error: true);
    if (!(rate > 0)) return _toast('أدخل سعر القبض', error: true);

    final when = DateTime(_date.year, _date.month, _date.day, 12);
    final key = monthKeyOf(when);
    final editingId = widget.recorded?.id;
    final duplicate = store.transactions.any(
      (t) => t.isSalary && monthKeyOf(t.date) == key && t.id != editingId,
    );
    if (duplicate) {
      return _toast('راتب ${monthLabel(key)} مسجّل سابقاً، عدّله بدلاً من ذلك', error: true);
    }

    setState(() => _busy = true);
    try {
      await store.repo.saveSalary(
        uid: store.uid,
        usd: usd,
        rate: rate,
        date: when,
        editingId: editingId,
      );
      store.setMonth(key);
      if (!mounted) return;
      _toast(editingId != null ? 'تم تعديل الراتب ✓' : 'تم تسجيل الراتب ✓');
      Navigator.of(context).pop();
    } catch (_) {
      if (!mounted) return;
      _toast('تعذّر الحفظ. تحقق من الاتصال وحاول مجدداً.', error: true);
      setState(() => _busy = false);
    }
  }

  Future<void> _remove() async {
    final editing = widget.recorded;
    if (editing == null) return;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        backgroundColor: AppColors.sheetBackground,
        title: const Text('حذف تسجيل راتب هذا الشهر؟'),
        actions: [
          TextButton(onPressed: () => Navigator.of(dialogContext).pop(false), child: const Text('إلغاء')),
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('حذف', style: TextStyle(color: AppColors.over)),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;

    final store = context.read<FinanceStore>();
    setState(() => _busy = true);
    try {
      await store.repo.deleteTransaction(store.uid, editing.id);
      if (!mounted) return;
      _toast('تم حذف الراتب');
      Navigator.of(context).pop();
    } catch (_) {
      if (!mounted) return;
      _toast('تعذّر الحذف. حاول مجدداً.', error: true);
      setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final view = context.watch<FinanceStore>().view;
    final usdValue = double.tryParse(_usd.text.trim()) ?? 0;
    final rateValue = double.tryParse(_rate.text.trim()) ?? 0;
    final total = (usdValue > 0 && rateValue > 0) ? usdValue * rateValue : null;
    final editing = widget.recorded != null;

    return SheetScaffold(
      footer: Row(
        children: [
          if (editing) ...[
            PillButton(label: 'حذف', variant: PillVariant.danger, onPressed: _busy ? null : _remove),
            const SizedBox(width: 10),
          ],
          Expanded(
            child: PillButton(
              label: editing ? 'حفظ التعديل' : 'تسجيل الراتب',
              block: true,
              onPressed: _busy ? null : _save,
            ),
          ),
        ],
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: LabeledField(
                  label: 'الراتب بالدولار',
                  child: _NumberField(controller: _usd, hint: '0', onChanged: () => setState(() {})),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: LabeledField(
                  label: 'سعر القبض (ل.س لكل دولار)',
                  hint: Text(
                    _lastRateHint(context),
                    style: const TextStyle(fontSize: 11, color: AppColors.subtle),
                  ),
                  child: _NumberField(controller: _rate, onChanged: () => setState(() {})),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppColors.brand300.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: AppColors.brand300.withValues(alpha: 0.25)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text('الراتب بالليرة السورية', style: TextStyle(fontSize: 12, color: AppColors.subtle)),
                const SizedBox(height: 4),
                total != null
                    ? FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: AlignmentDirectional.centerStart,
                        child: MoneyText(
                          value: total,
                          currency: baseCurrency,
                          style: const TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: AppColors.brand200),
                        ),
                      )
                    : const Text('—', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: AppColors.brand200)),
                const SizedBox(height: 8),
                Text(
                  'تقديري الإعدادات: ${formatMoney(view.settings.fxRate)} ل.س لكل دولار بتاريخ ${view.settings.fxDate}. '
                  'الراتب يُسجَّل بالسعر الذي قُبض به فعلاً.',
                  style: const TextStyle(fontSize: 12, height: 1.6, color: AppColors.subtle),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          LabeledField(
            label: 'تاريخ القبض',
            child: InkWell(
              onTap: _pickDate,
              borderRadius: BorderRadius.circular(14),
              child: InputDecorator(
                decoration: fieldDecoration(),
                child: Text(toInputDate(_date), textDirection: TextDirection.ltr),
              ),
            ),
          ),
        ],
      ),
    );
  }

  String _lastRateHint(BuildContext context) {
    final lastRate = _lastRate(context.read<FinanceStore>().transactions, widget.recorded?.id);
    return lastRate != null ? 'آخر راتب قُبض بسعر ${_plain(lastRate)}' : 'السعر الذي قُبض به فعلاً';
  }
}

class _NumberField extends StatelessWidget {
  const _NumberField({required this.controller, required this.onChanged, this.hint});

  final TextEditingController controller;
  final VoidCallback onChanged;
  final String? hint;

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: controller,
      keyboardType: const TextInputType.numberWithOptions(decimal: true),
      style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
      decoration: fieldDecoration(hint: hint),
      onChanged: (_) => onChanged(),
    );
  }
}
