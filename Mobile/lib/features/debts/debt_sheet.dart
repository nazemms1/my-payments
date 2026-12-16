// نافذة الدين: إنشاء أو تعديل أو حذف. الحركة النقدية اختيارية، فإن كان الدين التزاماً فلا تتغير المحفظة.
// ترجمة لـ src/features/debts/DebtSheet.tsx
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../data/repository.dart';
import '../../domain/finance.dart';
import '../../domain/models.dart';
import '../../state/finance_store.dart';
import '../../ui/app_sheet.dart';
import '../../ui/theme.dart';
import '../../ui/widgets.dart';
import '../common/format.dart';

/// يفتح نافذة دين جديد، أو تعديل دين موجود إن مُرِّر
Future<void> openDebtSheet(BuildContext context, {required FinanceStore store, Debt? editing}) {
  return showAppSheet<void>(
    context,
    store: store,
    title: editing != null ? 'تعديل الدين' : 'دين جديد',
    builder: (_) => DebtSheet(editing: editing),
  );
}

class DebtSheet extends StatefulWidget {
  const DebtSheet({super.key, this.editing});

  final Debt? editing;

  @override
  State<DebtSheet> createState() => _DebtSheetState();
}

class _DebtSheetState extends State<DebtSheet> {
  late DebtDirection _direction = widget.editing?.direction ?? DebtDirection.lent;
  late final _person = TextEditingController(text: widget.editing?.person ?? '');
  late final _amount = TextEditingController(text: widget.editing != null ? _plain(widget.editing!.amount) : '');
  late final _currency = TextEditingController(text: widget.editing?.currency ?? baseCurrency);
  late final _note = TextEditingController(text: widget.editing?.note ?? '');
  late DateTime? _due = widget.editing?.dueDate;
  late bool _moveCash;
  Transaction? _openCash;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    final store = context.read<FinanceStore>();
    final editing = widget.editing;
    if (editing != null) {
      for (final t in store.transactions) {
        if (t.debtId == editing.id && t.debtRole == DebtRole.open) {
          _openCash = t;
          break;
        }
      }
    }
    _moveCash = _openCash != null;
  }

  @override
  void dispose() {
    _person.dispose();
    _amount.dispose();
    _currency.dispose();
    _note.dispose();
    super.dispose();
  }

  static String _plain(double v) => v == v.roundToDouble() ? v.toInt().toString() : v.toString();

  Future<void> _pickDue() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _due ?? DateTime.now(),
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
      locale: const Locale('ar'),
    );
    if (picked != null) setState(() => _due = DateTime(picked.year, picked.month, picked.day, 12));
  }

  Future<void> _save() async {
    final store = context.read<FinanceStore>();
    final value = double.tryParse(_amount.text.trim()) ?? 0;
    final cur = _currency.text.trim();
    if (_person.text.trim().isEmpty) return _toast('اكتب اسم الشخص', error: true);
    if (!(value > 0)) return _toast('أدخل مبلغاً أكبر من صفر', error: true);
    if (cur.isEmpty) return _toast('أدخل العملة', error: true);

    final input = DebtInput(
      direction: _direction,
      person: _person.text.trim(),
      amount: value,
      currency: cur,
      dueDate: _due,
      note: _note.text.trim(),
    );

    setState(() => _busy = true);
    try {
      final editing = widget.editing;
      if (editing != null) {
        await store.repo.updateDebt(store.uid, editing.id, input, moveCash: _moveCash, openCash: _openCash);
      } else {
        await store.repo.createDebt(store.uid, input, moveCash: _moveCash);
      }
      if (!mounted) return;
      _toast('تم حفظ الدين ✓');
      Navigator.of(context).pop();
    } catch (_) {
      if (!mounted) return;
      _toast('تعذّر الحفظ. تحقق من الاتصال وحاول مجدداً.', error: true);
      setState(() => _busy = false);
    }
  }

  Future<void> _remove() async {
    final editing = widget.editing;
    if (editing == null) return;
    final store = context.read<FinanceStore>();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.sheetBackground,
        title: const Text('حذف الدين'),
        content: Text('حذف الدين مع ${editing.person} وكل حركات سداده من المحفظة؟'),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(false), child: const Text('تراجع')),
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('حذف', style: TextStyle(color: AppColors.rose300)),
          ),
        ],
      ),
    );
    if (ok != true) return;
    setState(() => _busy = true);
    try {
      final linked = store.transactions.where((t) => t.debtId == editing.id).map((t) => t.id).toList();
      await store.repo.deleteDebt(store.uid, editing.id, linked);
      if (!mounted) return;
      _toast('تم حذف الدين');
      Navigator.of(context).pop();
    } catch (_) {
      if (!mounted) return;
      _toast('تعذّر الحذف. حاول مجدداً.', error: true);
      setState(() => _busy = false);
    }
  }

  void _toast(String message, {bool error = false}) => showToast(context, message, error: error);

  @override
  Widget build(BuildContext context) {
    final store = context.watch<FinanceStore>();
    final isUsd = _currency.text.trim() == usd;
    final isEditing = widget.editing != null;

    return SheetScaffold(
      footer: Row(
        children: [
          if (isEditing) ...[
            PillButton(label: 'حذف الدين', variant: PillVariant.danger, onPressed: _busy ? null : _remove),
            const SizedBox(width: 10),
          ],
          Expanded(
            child: PillButton(label: 'حفظ', block: true, onPressed: _busy ? null : _save),
          ),
        ],
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          _DirectionToggle(
            value: _direction,
            onChanged: (d) => setState(() => _direction = d),
          ),
          const SizedBox(height: 16),
          LabeledField(
            label: 'الشخص',
            child: TextField(
              controller: _person,
              autocorrect: false,
              decoration: fieldDecoration(hint: 'مثال: أحمد'),
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                flex: 14,
                child: LabeledField(
                  label: 'المبلغ',
                  child: TextField(
                    controller: _amount,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
                    decoration: fieldDecoration(hint: '0'),
                    onChanged: (_) => setState(() {}),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                flex: 10,
                child: LabeledField(
                  label: 'العملة',
                  child: TextField(
                    controller: _currency,
                    decoration: fieldDecoration(),
                    onChanged: (_) => setState(() {}),
                  ),
                ),
              ),
            ],
          ),
          if (isUsd) ...[
            const SizedBox(height: 8),
            Text(
              'يُحفظ المبلغ بالدولار كما هو، ولا يحتاج سعر صرف. معادله بالليرة تقدير بسعر الإعدادات الحالي '
              '(${formatMoney(store.view.settings.fxRate)} ل.س لكل دولار) ويتغير معه فقط.',
              style: const TextStyle(fontSize: 12, height: 1.6, color: AppColors.subtle),
            ),
          ],
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: LabeledField(
                  label: 'موعد السداد',
                  child: InkWell(
                    onTap: _pickDue,
                    borderRadius: BorderRadius.circular(14),
                    child: InputDecorator(
                      decoration: fieldDecoration(),
                      child: Text(_due != null ? toInputDate(_due!) : 'بدون موعد',
                          textDirection: TextDirection.ltr),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: LabeledField(
                  label: 'ملاحظة',
                  child: TextField(controller: _note, decoration: fieldDecoration(hint: 'اختيارية')),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          InkWell(
            borderRadius: BorderRadius.circular(16),
            onTap: () => setState(() => _moveCash = !_moveCash),
            child: Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: Colors.black.withValues(alpha: 0.15),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: Colors.white.withValues(alpha: 0.1)),
              ),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Checkbox(
                    value: _moveCash,
                    activeColor: AppColors.brand400,
                    onChanged: (v) => setState(() => _moveCash = v ?? false),
                  ),
                  const SizedBox(width: 6),
                  const Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('حركة نقدية في المحفظة', style: TextStyle(fontWeight: FontWeight.w700)),
                        SizedBox(height: 4),
                        Text(
                          'فعّله فقط إن استلمت المبلغ نقداً (دين عليك) أو أعطيته نقداً (دين لك) الآن. '
                          'اتركه فارغاً إن كان الدين التزاماً، فلا يتغير رصيد المحفظة.',
                          style: TextStyle(fontSize: 12, height: 1.5, color: AppColors.subtle),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _DirectionToggle extends StatelessWidget {
  const _DirectionToggle({required this.value, required this.onChanged});

  final DebtDirection value;
  final ValueChanged<DebtDirection> onChanged;

  @override
  Widget build(BuildContext context) {
    return SegmentedBox<DebtDirection>(
      value: value,
      onChanged: onChanged,
      options: const [
        (value: DebtDirection.lent, label: 'مستحق لي'),
        (value: DebtDirection.borrowed, label: 'مستحق عليّ'),
      ],
    );
  }
}
