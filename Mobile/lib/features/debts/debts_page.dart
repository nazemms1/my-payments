// صفحة الديون: ملخص لكل عملة، ومستحق لك أو عليك، وكل دين بتقدم سداده. ترجمة لـ DebtsPage.tsx
// مع نافذتي تسجيل السداد وتغيير مصدره (SettleSheet.tsx و PaymentSheet.tsx).
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../domain/finance.dart';
import '../../domain/models.dart';
import '../../domain/view.dart';
import '../../state/finance_store.dart';
import '../../ui/app_sheet.dart';
import '../../ui/theme.dart';
import '../../ui/widgets.dart';
import '../common/format.dart';
import 'debt_sheet.dart';

class DebtsPage extends StatefulWidget {
  const DebtsPage({super.key});

  @override
  State<DebtsPage> createState() => _DebtsPageState();
}

class _DebtsPageState extends State<DebtsPage> {
  DebtDirection _direction = DebtDirection.lent;

  @override
  Widget build(BuildContext context) {
    final store = context.watch<FinanceStore>();
    final view = store.view;
    final totals = debtTotals(view.debts);
    final byCurrency = debtTotalsByCurrency(view.debts);
    final list = view.debts.where((d) => d.direction == _direction).toList()..sort(_compareDebts);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            const Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('الديون', style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800)),
                  SizedBox(height: 2),
                  Text('ما لك عند الآخرين وما عليك لهم، والسدادات حتى الآن',
                      style: TextStyle(fontSize: 12, color: AppColors.subtle)),
                ],
              ),
            ),
            PillButton(label: 'دين جديد', small: true, onPressed: () => openDebtSheet(context, store: store)),
          ],
        ),
        const SizedBox(height: 16),
        Row(
          children: [
            Expanded(
              child: _SummaryCell(
                label: 'مستحق لي',
                rows: [for (final r in byCurrency) (currency: r.currency, value: r.owedToMe)],
                estimate: totals.owedToMe,
                tone: AppColors.lent,
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: _SummaryCell(
                label: 'مستحق عليّ',
                rows: [for (final r in byCurrency) (currency: r.currency, value: r.iOwe)],
                estimate: totals.iOwe,
                tone: AppColors.borrowed,
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: _SummaryCell(
                label: 'الصافي',
                rows: [for (final r in byCurrency) (currency: r.currency, value: r.net)],
                estimate: totals.net,
                tone: totals.net >= 0 ? AppColors.brand200 : AppColors.rose300,
                signed: true,
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        SegmentedBox<DebtDirection>(
          value: _direction,
          onChanged: (d) => setState(() => _direction = d),
          options: const [
            (value: DebtDirection.lent, label: 'مستحق لي'),
            (value: DebtDirection.borrowed, label: 'مستحق عليّ'),
          ],
        ),
        const SizedBox(height: 14),
        if (list.isEmpty)
          GlassCard(
            child: EmptyStateBox(
              message: _direction == DebtDirection.lent ? 'لا توجد ديون مستحقة لك.' : 'لا توجد ديون مستحقة عليك.',
            ),
          )
        else
          for (final debt in list) ...[
            _DebtCard(
              debt: debt,
              onSettle: () => openSettleSheet(context, store: store, debt: debt),
              onEdit: () => openDebtSheet(context, store: store, editing: debt.debt),
            ),
            const SizedBox(height: 12),
          ],
      ],
    );
  }
}

/// الديون المفتوحة أولاً، ثم الأقرب استحقاقاً، ثم الأسماء
int _compareDebts(DebtView a, DebtView b) {
  if (a.settled != b.settled) return a.settled ? 1 : -1;
  final aDays = a.daysLeft ?? 1 << 30;
  final bDays = b.daysLeft ?? 1 << 30;
  if (aDays != bDays) return aDays - bDays;
  return a.person.compareTo(b.person);
}

/// حالة الاستحقاق كنص ولون
({String text, Tone tone}) dueChip(DebtView debt) {
  if (debt.settled) return (text: 'تم السداد بالكامل', tone: Tone.ok);
  final days = debt.daysLeft;
  if (days == null) return (text: 'بدون موعد', tone: Tone.neutral);
  if (days < 0) return (text: 'متأخر ${-days} يوم', tone: Tone.over);
  if (days == 0) return (text: 'يستحق اليوم', tone: Tone.danger);
  if (days <= 7) return (text: 'يستحق خلال $days يوم', tone: Tone.warn);
  return (text: 'متبقٍ $days يوم', tone: Tone.neutral);
}

class _SummaryCell extends StatelessWidget {
  const _SummaryCell({required this.label, required this.rows, required this.estimate, required this.tone, this.signed = false});

  final String label;
  final List<({String currency, double value})> rows;
  final double estimate;
  final Color tone;
  final bool signed;

  @override
  Widget build(BuildContext context) {
    final visible = rows.where((r) => r.value != 0).toList();
    return GlassCard(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 12, color: AppColors.subtle)),
          const SizedBox(height: 6),
          if (visible.isEmpty)
            MoneyText(value: 0, currency: baseCurrency, style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: tone))
          else
            for (final row in visible)
              FittedBox(
                fit: BoxFit.scaleDown,
                alignment: AlignmentDirectional.centerStart,
                child: MoneyText(
                  value: row.value,
                  currency: row.currency,
                  signed: signed,
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800, color: tone),
                ),
              ),
          const SizedBox(height: 4),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: AlignmentDirectional.centerStart,
            child: Text.rich(
              TextSpan(
                style: const TextStyle(fontSize: 11, color: AppColors.subtle),
                children: [
                  const TextSpan(text: '≈ '),
                  WidgetSpan(
                    alignment: PlaceholderAlignment.middle,
                    child: MoneyText(
                      value: estimate,
                      currency: baseCurrency,
                      signed: signed,
                      style: const TextStyle(fontSize: 11, color: AppColors.subtle),
                    ),
                  ),
                  const TextSpan(text: ' تقديراً'),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _DebtCard extends StatelessWidget {
  const _DebtCard({required this.debt, required this.onSettle, required this.onEdit});

  final DebtView debt;
  final VoidCallback onSettle;
  final VoidCallback onEdit;

  @override
  Widget build(BuildContext context) {
    final chip = dueChip(debt);
    final isForeign = debt.currency != baseCurrency;

    return GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(debt.person, maxLines: 1, overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                    if (debt.note.isNotEmpty)
                      Text(debt.note, maxLines: 1, overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontSize: 12, color: AppColors.subtle)),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              StatusPill(tone: chip.tone, label: chip.text),
            ],
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: _Figure(
                  label: 'الأصل',
                  child: MoneyText(value: debt.amount, currency: debt.currency,
                      style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _Figure(
                  label: 'المتبقي',
                  child: MoneyText(value: debt.remaining, currency: debt.currency,
                      style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15)),
                  footer: isForeign
                      ? MoneyText(value: debt.remainingBase, currency: baseCurrency,
                          style: const TextStyle(fontSize: 11, color: AppColors.subtle))
                      : null,
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          AppProgressBar(value: debt.pct, tone: debt.settled ? Tone.ok : Tone.brand),
          const SizedBox(height: 8),
          Text(
            'تم سداد ${formatMoney(debt.paid)} ${debt.currency}'
            '${debt.dueDate != null ? ' · الاستحقاق ${shortDate(debt.dueDate!)}' : ' · بدون موعد محدد'}',
            style: const TextStyle(fontSize: 12, color: AppColors.subtle),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: PillButton(
                  label: debt.settled ? 'مسدَّد بالكامل' : 'تسجيل سداد',
                  block: true,
                  onPressed: debt.settled ? null : onSettle,
                ),
              ),
              const SizedBox(width: 10),
              PillButton(label: 'تعديل', variant: PillVariant.ghost, onPressed: onEdit),
            ],
          ),
        ],
      ),
    );
  }
}

class _Figure extends StatelessWidget {
  const _Figure({required this.label, required this.child, this.footer});

  final String label;
  final Widget child;
  final Widget? footer;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: Colors.black.withValues(alpha: 0.2), borderRadius: BorderRadius.circular(14)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 12, color: AppColors.subtle)),
          const SizedBox(height: 4),
          FittedBox(fit: BoxFit.scaleDown, alignment: AlignmentDirectional.centerStart, child: child),
          if (footer != null) ...[
            const SizedBox(height: 2),
            FittedBox(fit: BoxFit.scaleDown, alignment: AlignmentDirectional.centerStart, child: footer!),
          ],
        ],
      ),
    );
  }
}

/// نافذة تسجيل سداد على دين، وتقبل مصدر السداد لدين عليك
Future<void> openSettleSheet(BuildContext context, {required FinanceStore store, required DebtView debt}) {
  return showAppSheet<void>(
    context,
    store: store,
    title: 'تسجيل سداد',
    builder: (_) => SettleSheet(debt: debt),
  );
}

class SettleSheet extends StatefulWidget {
  const SettleSheet({super.key, required this.debt});

  final DebtView debt;

  @override
  State<SettleSheet> createState() => _SettleSheetState();
}

class _SettleSheetState extends State<SettleSheet> {
  late final _amount = TextEditingController(text: _plain(_remaining));
  DateTime _date = DateTime.now();
  Pocket _pocket = Pocket.cash;
  bool _busy = false;

  double get _remaining => (widget.debt.remaining * 100).roundToDouble() / 100;

  static String _plain(double v) => v == v.roundToDouble() ? v.toInt().toString() : v.toString();

  @override
  void dispose() {
    _amount.dispose();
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

  Future<void> _save() async {
    final store = context.read<FinanceStore>();
    final value = double.tryParse(_amount.text.trim()) ?? 0;
    if (!(value > 0)) return _toast('أدخل مبلغاً أكبر من صفر', error: true);
    if (value > widget.debt.remaining + 0.005) return _toast('المبلغ أكبر من المتبقي', error: true);

    setState(() => _busy = true);
    try {
      final lent = widget.debt.direction == DebtDirection.lent;
      await store.repo.recordPayment(
        uid: store.uid,
        debt: widget.debt.debt,
        amount: value,
        date: _date,
        pocket: lent ? Pocket.cash : _pocket,
      );
      final fullyPaid = value >= widget.debt.remaining - 0.005;
      if (!mounted) return;
      _toast(fullyPaid ? 'تم سداد الدين بالكامل ✓' : 'تم تسجيل السداد ✓');
      Navigator.of(context).pop();
    } catch (_) {
      if (!mounted) return;
      _toast('تعذّر الحفظ. تحقق من الاتصال وحاول مجدداً.', error: true);
      setState(() => _busy = false);
    }
  }

  void _toast(String message, {bool error = false}) => showToast(context, message, error: error);

  @override
  Widget build(BuildContext context) {
    final store = context.watch<FinanceStore>();
    final view = store.view;
    final debt = widget.debt;
    final isUsd = debt.currency == usd;
    final estimate = isUsd ? view.settings.fxRate : null;
    final value = double.tryParse(_amount.text.trim()) ?? 0;
    final baseValue = estimate != null && value > 0 ? value * estimate : null;
    final lent = debt.direction == DebtDirection.lent;

    final availableInSavings = view.holdings[debt.currency] ?? 0;
    final overSavings = _pocket == Pocket.savings && value > availableInSavings + 0.005;
    final availableInCash = walletBalance(store.transactions, debt.currency);
    final overCash = _pocket == Pocket.cash && value > availableInCash + 0.005;

    return SheetScaffold(
      footer: Row(
        children: [
          PillButton(
            label: 'سداد كامل',
            variant: PillVariant.ghost,
            onPressed: _busy ? null : () => setState(() => _amount.text = _plain(_remaining)),
          ),
          const SizedBox(width: 10),
          Expanded(child: PillButton(label: 'تسجيل السداد', block: true, onPressed: _busy ? null : _save)),
        ],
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
                Text(debt.person, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                const SizedBox(height: 4),
                Text.rich(TextSpan(
                  style: const TextStyle(fontSize: 13, color: AppColors.subtle),
                  children: [
                    TextSpan(text: lent ? 'مستحق لك' : 'مستحق عليك', ),
                    const TextSpan(text: ' · المتبقي '),
                    WidgetSpan(
                      alignment: PlaceholderAlignment.middle,
                      child: MoneyText(value: _remaining, currency: debt.currency,
                          style: const TextStyle(fontSize: 13, color: AppColors.ink2)),
                    ),
                  ],
                )),
                if (debt.remainingBase > 0 && isUsd) ...[
                  const SizedBox(height: 4),
                  Text(
                    '≈ ${formatMoney(debt.remainingBase)} ل.س تقديراً بسعر ${formatMoney(estimate!)}',
                    style: const TextStyle(fontSize: 12, color: AppColors.subtle),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 16),
          LabeledField(
            label: 'المبلغ المسدد',
            hint: baseValue != null
                ? Text('يساوي ${formatMoney(baseValue)} ل.س',
                    style: const TextStyle(fontSize: 12, color: AppColors.subtle))
                : null,
            child: TextField(
              controller: _amount,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
              decoration: fieldDecoration(hint: '0', suffix: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                child: Text(debt.currency, style: const TextStyle(color: AppColors.muted)),
              )),
              onChanged: (_) => setState(() {}),
            ),
          ),
          if (!lent) ...[
            const SizedBox(height: 14),
            const Text('مصدر مبلغ السداد', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AppColors.ink2)),
            const SizedBox(height: 6),
            SegmentedBox<Pocket>(
              value: _pocket,
              onChanged: (p) => setState(() => _pocket = p),
              options: const [
                (value: Pocket.cash, label: 'من المحفظة'),
                (value: Pocket.savings, label: 'من المدخرات'),
              ],
            ),
            const SizedBox(height: 8),
            _AvailabilityLine(
              label: _pocket == Pocket.savings ? 'المتاح في المدخرات' : 'المتاح في المحفظة',
              amount: _pocket == Pocket.savings ? availableInSavings : availableInCash,
              currency: debt.currency,
              over: _pocket == Pocket.savings ? overSavings : overCash,
            ),
          ],
          const SizedBox(height: 14),
          LabeledField(
            label: 'تاريخ السداد',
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
}

/// نافذة تفاصيل سداد موجود: تغيير مصدره فقط، لأن المبلغ والتاريخ والدين لا يتغيرون
Future<void> openPaymentSheet(BuildContext context, {required FinanceStore store, required Transaction payment}) {
  return showAppSheet<void>(
    context,
    store: store,
    title: 'سداد دين',
    builder: (_) => PaymentSheet(payment: payment),
  );
}

class PaymentSheet extends StatefulWidget {
  const PaymentSheet({super.key, required this.payment});

  final Transaction payment;

  @override
  State<PaymentSheet> createState() => _PaymentSheetState();
}

class _PaymentSheetState extends State<PaymentSheet> {
  late Pocket _pocket = widget.payment.pocket;
  bool _busy = false;

  Future<void> _save() async {
    final store = context.read<FinanceStore>();
    setState(() => _busy = true);
    try {
      await store.repo.setPaymentSource(store.uid, widget.payment.id, _pocket);
      if (!mounted) return;
      showToast(context, 'تم تغيير مصدر السداد ✓');
      Navigator.of(context).pop();
    } catch (_) {
      if (!mounted) return;
      showToast(context, 'تعذّر الحفظ. حاول مجدداً.', error: true);
      setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = context.watch<FinanceStore>();
    final payment = widget.payment;
    final view = store.view;
    final debt = view.debts.where((d) => d.id == payment.debtId).toList();
    final paysOut = payment.type == TxType.expense;
    final currency = payment.currency;
    final cashAvailable = walletBalance(store.transactions.where((t) => t.id != payment.id), currency);
    final savingsAvailable = (view.holdings[currency] ?? 0) + (payment.pocket == Pocket.savings ? payment.amount : 0);
    final available = _pocket == Pocket.cash ? cashAvailable : savingsAvailable;
    final over = paysOut && payment.amount > available + 0.005;
    final changed = _pocket != payment.pocket;

    return SheetScaffold(
      footer: PillButton(
        label: _busy ? 'جارٍ الحفظ…' : 'حفظ مصدر السداد',
        block: true,
        onPressed: (_busy || !paysOut || !changed) ? null : _save,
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
                Text(debt.isNotEmpty ? debt.first.person : 'دين',
                    style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
                const SizedBox(height: 4),
                Text(
                  '${formatMoney(payment.amount)} $currency · ${dayLabel(payment.date, view.today)}',
                  style: const TextStyle(fontSize: 13, color: AppColors.ink2),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          if (paysOut) ...[
            const Text('مصدر السداد', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AppColors.ink2)),
            const SizedBox(height: 6),
            SegmentedBox<Pocket>(
              value: _pocket,
              onChanged: (p) => setState(() => _pocket = p),
              options: const [
                (value: Pocket.cash, label: 'من المحفظة'),
                (value: Pocket.savings, label: 'من المدخرات'),
              ],
            ),
            const SizedBox(height: 8),
            _AvailabilityLine(
              label: _pocket == Pocket.cash ? 'المتاح في المحفظة' : 'المتاح في المدخرات',
              amount: available,
              currency: currency,
              over: over,
            ),
            const SizedBox(height: 10),
            const Text(
              'تغيير المصدر ينقل أثر هذا السداد بين المحفظة والمدخرات. المبلغ والتاريخ والدين لا يتغيرون.',
              style: TextStyle(fontSize: 12, height: 1.6, color: AppColors.subtle),
            ),
          ] else
            const Text(
              'سداد مقبوض يدخل المحفظة دائماً، ولا يُغيَّر مصدره.',
              style: TextStyle(fontSize: 12, height: 1.6, color: AppColors.subtle),
            ),
        ],
      ),
    );
  }
}

class _AvailabilityLine extends StatelessWidget {
  const _AvailabilityLine({required this.label, required this.amount, required this.currency, required this.over});

  final String label;
  final double amount;
  final String currency;
  final bool over;

  @override
  Widget build(BuildContext context) {
    return Text(
      '$label: ${formatMoney(amount)} $currency${over ? ' · المبلغ أكبر من المتاح' : ''}',
      style: TextStyle(
        fontSize: 12,
        color: over ? AppColors.rose300 : AppColors.subtle,
        fontWeight: over ? FontWeight.w600 : FontWeight.w400,
      ),
    );
  }
}
