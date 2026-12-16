// الصفحة الرئيسية للشهر المعروض. ترجمة لـ src/features/home/*.tsx
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../domain/finance.dart';
import '../../domain/models.dart';
import '../../domain/view.dart';
import '../../state/finance_store.dart';
import '../../ui/theme.dart';
import '../../ui/widgets.dart';
import '../common/format.dart';
import '../common/month_bar.dart';
import '../common/open_entry.dart';
import '../debts/debt_sheet.dart';
import '../money/money_page.dart' show openMoneyScreen;
import '../salary/salary_sheet.dart';
import '../transactions/transaction_row.dart';
import '../transactions/transaction_sheet.dart';
import '../voice/voice_sheet.dart';

class HomePage extends StatelessWidget {
  const HomePage({super.key});

  @override
  Widget build(BuildContext context) {
    final store = context.watch<FinanceStore>();
    final view = store.view;
    final recent = store.transactions.where((t) => monthKeyOf(t.date) == store.month).take(5).toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const MonthBar(),
        const SizedBox(height: 16),
        HeroCard(view: view),
        const SizedBox(height: 14),
        AlertsCard(view: view),
        const SizedBox(height: 14),
        LedgerCard(view: view),
        const SizedBox(height: 14),
        MonthStripCard(view: view),
        const SizedBox(height: 14),
        KpiRow(view: view),
        const SizedBox(height: 14),
        SalaryCard(view: view),
        const SizedBox(height: 14),
        BudgetCard(view: view),
        const SizedBox(height: 14),
        RecentCard(month: store.month, recent: recent),
        const SizedBox(height: 14),
        CategoriesCard(view: view),
      ],
    );
  }
}

/// أهم التنبيهات، والأخطر أولاً
class AlertsCard extends StatelessWidget {
  const AlertsCard({super.key, required this.view});

  final FinanceView view;

  @override
  Widget build(BuildContext context) {
    final shown = view.alerts.take(4).toList();
    return GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const CardHead(title: 'التنبيهات', hint: 'الأهم أولاً'),
          if (shown.isEmpty)
            const EmptyStateBox(message: 'لا توجد تنبيهات الآن.')
          else
            for (final alert in shown) ...[_AlertTile(alert: alert), const SizedBox(height: 8)],
        ],
      ),
    );
  }
}

class _AlertTile extends StatelessWidget {
  const _AlertTile({required this.alert});

  final Alert alert;

  @override
  Widget build(BuildContext context) {
    final color = switch (alert.level) {
      AlertLevel.danger => AppColors.over,
      AlertLevel.warn => AppColors.savings,
      AlertLevel.info => AppColors.lent,
      AlertLevel.ok => AppColors.brand400,
    };
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: color.withValues(alpha: 0.3)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(alert.title, style: const TextStyle(fontWeight: FontWeight.w700)),
          const SizedBox(height: 3),
          Text(alert.text, style: const TextStyle(fontSize: 13, color: AppColors.ink2)),
        ],
      ),
    );
  }
}

/// البطاقة الرئيسية: رصيد كل عملة بنهاية الشهر المعروض، مع المرحّل وتقدّم الشهر والديون والإجراءات
class HeroCard extends StatelessWidget {
  const HeroCard({super.key, required this.view});

  final FinanceView view;

  @override
  Widget build(BuildContext context) {
    final store = context.read<FinanceStore>();
    final status = _statusOf(view.alerts);
    final totals = debtTotals(view.debts);
    final plan = view.monthPlan;

    final primary = view.ledgers.where((l) => l.currency == baseCurrency).toList();
    final others = view.ledgers.where((l) => l.currency != baseCurrency).toList();
    final closing = primary.isEmpty ? 0.0 : primary.first.closing;
    final opening = primary.isEmpty ? 0.0 : primary.first.opening;
    final negative = closing < 0;
    final progress = plan.daysInMonth > 0 ? plan.elapsed / plan.daysInMonth * 100 : 0.0;

    return HeroCardBox(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(
                  plan.current ? 'رصيدك الآن' : 'رصيدك بنهاية ${monthLabel(view.month)}',
                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500, color: Colors.white70),
                ),
              ),
              StatusPill(tone: status.tone, label: status.label),
            ],
          ),
          const SizedBox(height: 12),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: AlignmentDirectional.centerStart,
            child: MoneyText(
              value: closing,
              currency: baseCurrency,
              style: TextStyle(
                fontSize: 40,
                fontWeight: FontWeight.w800,
                color: negative ? AppColors.rose200 : Colors.white,
              ),
            ),
          ),
          const SizedBox(height: 8),
          Text.rich(
            TextSpan(
              style: const TextStyle(fontSize: 13, color: Colors.white70),
              children: [
                if (opening == 0)
                  const TextSpan(text: 'لم يُرحَّل شيء من الشهر السابق.')
                else ...[
                  const TextSpan(text: 'المرحّل من الشهر السابق '),
                  WidgetSpan(
                    alignment: PlaceholderAlignment.middle,
                    child: MoneyText(
                      value: opening,
                      currency: baseCurrency,
                      style: const TextStyle(fontSize: 13, color: Colors.white),
                    ),
                  ),
                ],
              ],
            ),
          ),
          if (others.isNotEmpty) ...[
            const SizedBox(height: 16),
            for (final ledger in others) ...[
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: Colors.black.withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: Colors.white.withValues(alpha: 0.1)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('${ledger.currency} بنهاية الشهر',
                        style: const TextStyle(fontSize: 12, color: Colors.white60)),
                    const SizedBox(height: 4),
                    FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: AlignmentDirectional.centerStart,
                      child: MoneyText(
                        value: ledger.closing,
                        currency: ledger.currency,
                        style: TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.w800,
                          color: ledger.closing < 0 ? AppColors.rose200 : Colors.white,
                        ),
                      ),
                    ),
                    Text('المرحّل ${formatMoney(ledger.opening)} ${ledger.currency}',
                        style: const TextStyle(fontSize: 12, color: Colors.white60)),
                  ],
                ),
              ),
              const SizedBox(height: 10),
            ],
          ],
          if (plan.current) ...[
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: Text('مضى ${plan.elapsed} من ${plan.daysInMonth} يوماً',
                      style: const TextStyle(fontSize: 12, color: Colors.white60)),
                ),
                Text('${progress.round()}%', style: const TextStyle(fontSize: 12, color: Colors.white60)),
              ],
            ),
            const SizedBox(height: 6),
            ClipRRect(
              borderRadius: BorderRadius.circular(999),
              child: LinearProgressIndicator(
                value: (progress / 100).clamp(0.0, 1.0).toDouble(),
                minHeight: 6,
                backgroundColor: Colors.white.withValues(alpha: 0.15),
                color: Colors.white70,
              ),
            ),
          ],
          if (totals.iOwe > 0 || totals.owedToMe > 0) ...[
            const SizedBox(height: 14),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                if (totals.iOwe > 0)
                  _DebtChip(label: 'عليك', value: totals.iOwe, color: AppColors.borrowed),
                if (totals.owedToMe > 0)
                  _DebtChip(label: 'لك', value: totals.owedToMe, color: AppColors.lent),
              ],
            ),
          ],
          const SizedBox(height: 18),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              _HeroAction(
                icon: Icons.add_rounded,
                label: 'عملية',
                onTap: () => openTransactionSheet(context, store: store),
              ),
              _HeroAction(
                icon: Icons.mic_rounded,
                label: 'تسجيل صوتي',
                onTap: () => openVoiceSheet(context, store: store),
              ),
              _HeroAction(
                icon: Icons.savings_rounded,
                label: 'الراتب',
                onTap: () => openSalarySheet(context, store: store, recorded: view.recordedSalary),
              ),
              _HeroAction(
                icon: Icons.handshake_rounded,
                label: 'دين',
                onTap: () => openDebtSheet(context, store: store),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _DebtChip extends StatelessWidget {
  const _DebtChip({required this.label, required this.value, required this.color});

  final String label;
  final double value;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.2),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: color.withValues(alpha: 0.4)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text('$label ', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
          MoneyText(value: value, currency: baseCurrency, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w700)),
        ],
      ),
    );
  }
}

class _HeroAction extends StatelessWidget {
  const _HeroAction({required this.icon, required this.label, required this.onTap});

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white.withValues(alpha: 0.12),
      borderRadius: BorderRadius.circular(999),
      child: InkWell(
        borderRadius: BorderRadius.circular(999),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 9),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 17, color: Colors.white),
              const SizedBox(width: 6),
              Text(label, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w600, fontSize: 13)),
            ],
          ),
        ),
      ),
    );
  }
}

({Tone tone, String label}) _statusOf(List<Alert> alerts) {
  final top = alerts.isEmpty ? null : alerts.first.level;
  if (top == AlertLevel.danger) return (tone: Tone.over, label: 'تحتاج انتباهاً');
  if (top == AlertLevel.warn) return (tone: Tone.warn, label: 'اقتربت من الحد');
  return (tone: Tone.ok, label: 'وضعك مستقر');
}

/// كشف الشهر لكل عملة: يبدأ بالمرحّل، ثم كل حركة، وينتهي بالمتبقي الذي ينتقل للشهر التالي
class LedgerCard extends StatelessWidget {
  const LedgerCard({super.key, required this.view});

  final FinanceView view;

  @override
  Widget build(BuildContext context) {
    final nextLabel = monthLabel(shiftMonth(view.month, 1));
    return GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          CardHead(title: 'كشف الشهر', hint: 'المتبقي ينتقل تلقائياً إلى $nextLabel'),
          for (final ledger in view.ledgers) ...[
            _LedgerBlock(ledger: ledger, nextLabel: nextLabel),
            const SizedBox(height: 22),
          ],
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: TextButton(
              onPressed: () => openMoneyScreen(context),
              child: const Text('أموالي: كل ما أملكه، وكشف كل حركة ←',
                  style: TextStyle(color: AppColors.brand200, fontWeight: FontWeight.w700)),
            ),
          ),
        ],
      ),
    );
  }
}

class _LedgerLine {
  const _LedgerLine(this.label, this.value, this.sign, this.color);
  final String label;
  final double value;
  final String sign;
  final Color color;
}

class _LedgerBlock extends StatelessWidget {
  const _LedgerBlock({required this.ledger, required this.nextLabel});

  final CashLedger ledger;
  final String nextLabel;

  @override
  Widget build(BuildContext context) {
    final lines = [
      _LedgerLine('المرحّل من الشهر السابق', ledger.opening, '', AppColors.ink2),
      _LedgerLine('الدخل', ledger.income, '+', AppColors.income),
      _LedgerLine('سداد ديون لك', ledger.debtIn, '+', AppColors.lent),
      _LedgerLine('صرف من عملة أخرى', ledger.exchangeIn, '+', AppColors.brand200),
      _LedgerLine('سحب من المدخرات', ledger.savingsOut, '+', AppColors.savings),
      _LedgerLine('تسوية الرصيد', ledger.adjustment, ledger.adjustment < 0 ? '−' : '+', AppColors.ink2),
      _LedgerLine('المصاريف', ledger.expense, '−', AppColors.expense),
      _LedgerLine('سداد ديون عليك', ledger.debtOut, '−', AppColors.borrowed),
      _LedgerLine('صرف إلى عملة أخرى', ledger.exchangeOut, '−', AppColors.brand200),
      _LedgerLine('نقل إلى المدخرات', ledger.savingsIn, '−', AppColors.savings),
    ];
    final visible = <_LedgerLine>[];
    for (var i = 0; i < lines.length; i++) {
      if (i == 0 || lines[i].value != 0) visible.add(lines[i]);
    }

    final spent = ledger.expense + ledger.debtOut;
    final saved = ledger.savingsIn;
    final remaining = ledger.closing < 0 ? 0.0 : ledger.closing;
    final total = spent + saved + remaining;
    int pct(double value) => total > 0 ? (value / total * 100).round() : 0;
    final closingNegative = ledger.closing < 0;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(ledger.currency, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
        const SizedBox(height: 10),
        for (final line in visible)
          Padding(
            padding: const EdgeInsets.only(bottom: 9),
            child: Row(
              children: [
                Expanded(child: Text(line.label, style: const TextStyle(color: AppColors.ink2, fontSize: 13.5))),
                MoneyText(
                  value: line.value.abs(),
                  currency: ledger.currency,
                  style: TextStyle(color: line.color, fontWeight: FontWeight.w600, fontSize: 13.5),
                ),
              ],
            ),
          ),
        const Divider(color: Colors.white12, height: 20),
        Row(
          children: [
            const Expanded(child: Text('المتبقي بنهاية الشهر', style: TextStyle(fontWeight: FontWeight.w700))),
            Text(closingNegative ? '−' : '', style: const TextStyle(color: AppColors.over, fontWeight: FontWeight.w800)),
            MoneyText(
              value: ledger.closing.abs(),
              currency: ledger.currency,
              style: TextStyle(
                fontSize: 17,
                fontWeight: FontWeight.w800,
                color: closingNegative ? AppColors.over : AppColors.brand200,
              ),
            ),
          ],
        ),
        if (total > 0) ...[
          const SizedBox(height: 12),
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: SizedBox(
              height: 12,
              child: Row(
                children: [
                  if (pct(spent) > 0) Expanded(flex: pct(spent), child: Container(color: AppColors.expense)),
                  if (pct(saved) > 0) Expanded(flex: pct(saved), child: Container(color: AppColors.savings)),
                  if (pct(remaining) > 0) Expanded(flex: pct(remaining), child: Container(color: AppColors.brand400)),
                ],
              ),
            ),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 14,
            runSpacing: 4,
            children: [
              _Legend(color: AppColors.expense, text: 'خرج ${pct(spent)}%'),
              _Legend(color: AppColors.savings, text: 'للمدخرات ${pct(saved)}%'),
              _Legend(color: AppColors.brand400, text: 'متبقٍ ${pct(remaining)}%'),
            ],
          ),
        ],
        const SizedBox(height: 10),
        Text(
          closingNegative
              ? 'عجز ${formatMoney(ledger.closing.abs())} ${ledger.currency} ينقص من رصيد $nextLabel حتى يُعالج.'
              : 'المتبقي ${formatMoney(ledger.closing)} ${ledger.currency} يُرحَّل إلى $nextLabel ويبدأ به رصيده.',
          style: const TextStyle(fontSize: 12, height: 1.5, color: AppColors.subtle),
        ),
      ],
    );
  }
}

class _Legend extends StatelessWidget {
  const _Legend({required this.color, required this.text});

  final Color color;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(width: 8, height: 8, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
        const SizedBox(width: 6),
        Text(text, style: const TextStyle(fontSize: 12, color: AppColors.subtle)),
      ],
    );
  }
}

/// متابعة الأشهر: رصيد الليرة بنهاية آخر ستة أشهر، مع فرق كل شهر عن سابقه
class MonthStripCard extends StatelessWidget {
  const MonthStripCard({super.key, required this.view});

  final FinanceView view;

  @override
  Widget build(BuildContext context) {
    final store = context.read<FinanceStore>();
    final primary = view.history.where((h) => h.currency == baseCurrency).toList();
    if (primary.isEmpty) return const SizedBox.shrink();
    final usdHistory = view.history.where((h) => h.currency == usd).toList();
    final months = primary.first.months;
    final start = months.length - 6;

    return GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const CardHead(title: 'متابعة الأشهر', hint: 'رصيد كل شهر بنهايته، ويبدأ الشهر التالي بمتبقيه'),
          SizedBox(
            height: 128,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              itemCount: 6,
              separatorBuilder: (_, __) => const SizedBox(width: 10),
              itemBuilder: (context, index) {
                final ledger = months[start + index];
                final previous = (start + index - 1) >= 0 ? months[start + index - 1] : null;
                final delta = previous != null ? ledger.closing - previous.closing : null;
                CashLedger? usdLedger;
                for (final h in usdHistory) {
                  for (final m in h.months) {
                    if (m.key == ledger.key) usdLedger = m;
                  }
                }
                final selected = ledger.key == view.month;
                return InkWell(
                  borderRadius: BorderRadius.circular(16),
                  onTap: () => store.setMonth(ledger.key),
                  child: Container(
                    width: 152,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: selected ? AppColors.brand300.withValues(alpha: 0.12) : Colors.black.withValues(alpha: 0.15),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: selected ? AppColors.brand300.withValues(alpha: 0.5) : Colors.white.withValues(alpha: 0.1),
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Text(shortMonthLabel(ledger.key), style: const TextStyle(fontSize: 12, color: AppColors.subtle)),
                        FittedBox(
                          fit: BoxFit.scaleDown,
                          alignment: AlignmentDirectional.centerStart,
                          child: MoneyText(
                            value: ledger.closing,
                            currency: baseCurrency,
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w700,
                              color: ledger.closing < 0 ? AppColors.over : AppColors.ink,
                            ),
                          ),
                        ),
                        if (usdLedger != null && (usdLedger.opening != 0 || usdLedger.closing != 0))
                          FittedBox(
                            fit: BoxFit.scaleDown,
                            alignment: AlignmentDirectional.centerStart,
                            child: MoneyText(
                              value: usdLedger.closing,
                              currency: usd,
                              style: TextStyle(fontSize: 12, color: usdLedger.closing < 0 ? AppColors.over : AppColors.ink2),
                            ),
                          ),
                        if (delta != null)
                          Text(
                            '${delta >= 0 ? '▲' : '▼'} ${formatMoney(delta.abs())}',
                            textDirection: TextDirection.ltr,
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w700,
                              color: delta >= 0 ? AppColors.brand300 : AppColors.rose300,
                            ),
                          ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

/// مؤشرات الشهر: الدخل والمصاريف والمدخرات والمتبقي، لكل عملة مع مقارنتها بالشهر السابق
class KpiRow extends StatelessWidget {
  const KpiRow({super.key, required this.view});

  final FinanceView view;

  @override
  Widget build(BuildContext context) {
    final cells = <({String label, double Function(CurrencyBreakdown) pick, bool goodWhenUp, Color tone})>[
      (label: 'الدخل', pick: (g) => g.income, goodWhenUp: true, tone: AppColors.income),
      (label: 'المصاريف', pick: (g) => g.expense, goodWhenUp: false, tone: AppColors.expense),
      (label: 'المدخرات', pick: (g) => g.saved, goodWhenUp: true, tone: AppColors.savings),
      (label: 'المتبقي', pick: (g) => g.remaining, goodWhenUp: true, tone: AppColors.lent),
    ];

    return LayoutBuilder(builder: (context, constraints) {
      final wide = constraints.maxWidth > 560;
      final width = (constraints.maxWidth - 10) / (wide ? 4 : 2);
      return Wrap(
        spacing: 10,
        runSpacing: 10,
        children: [
          for (final cell in cells)
            SizedBox(
              width: width,
              child: GlassCard(
                padding: const EdgeInsets.all(14),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(cell.label, style: const TextStyle(fontSize: 12, color: AppColors.subtle)),
                    const SizedBox(height: 6),
                    if (view.breakdown.isEmpty)
                      MoneyText(value: 0, currency: baseCurrency, style: TextStyle(color: cell.tone, fontSize: 18, fontWeight: FontWeight.w800))
                    else
                      for (final group in view.breakdown) ...[
                        _KpiValue(
                          current: cell.pick(group),
                          previous: _previousOf(view, group.currency, cell.pick),
                          currency: group.currency,
                          tone: cell.tone,
                          goodWhenUp: cell.goodWhenUp,
                        ),
                        const SizedBox(height: 6),
                      ],
                  ],
                ),
              ),
            ),
        ],
      );
    });
  }

  double? _previousOf(FinanceView view, String currency, double Function(CurrencyBreakdown) pick) {
    for (final prev in view.prevBreakdown) {
      if (prev.currency == currency) return pick(prev);
    }
    return null;
  }
}

class _KpiValue extends StatelessWidget {
  const _KpiValue({
    required this.current,
    required this.previous,
    required this.currency,
    required this.tone,
    required this.goodWhenUp,
  });

  final double current;
  final double? previous;
  final String currency;
  final Color tone;
  final bool goodWhenUp;

  @override
  Widget build(BuildContext context) {
    final cmp = compareValues(current, previous ?? 0);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        FittedBox(
          fit: BoxFit.scaleDown,
          alignment: AlignmentDirectional.centerStart,
          child: MoneyText(value: current, currency: currency, style: TextStyle(color: tone, fontSize: 18, fontWeight: FontWeight.w800)),
        ),
        const SizedBox(height: 2),
        if (cmp.pct == null)
          const Text('بلا مقارنة للشهر السابق', style: TextStyle(fontSize: 11, color: AppColors.subtle))
        else
          Builder(builder: (context) {
            final up = cmp.diff >= 0;
            final good = up == goodWhenUp;
            return Text(
              '${up ? '▲' : '▼'} ${cmp.pct!.abs().toStringAsFixed(0)}% عن الشهر السابق',
              textDirection: TextDirection.ltr,
              style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: good ? AppColors.brand300 : AppColors.rose300),
            );
          }),
      ],
    );
  }
}

/// الراتب الشهري: قيمته بالليرة، وكيف قُبض، وتوزيعه على الاحتياجات والرغبات والادخار
class SalaryCard extends StatelessWidget {
  const SalaryCard({super.key, required this.view});

  final FinanceView view;

  @override
  Widget build(BuildContext context) {
    final store = context.read<FinanceStore>();
    final recorded = view.recordedSalary;
    final salary = view.salary;
    final plan = view.budgetPlan;
    final usage = view.usage;
    final settings = view.settings;

    final hint = recorded != null
        ? 'مسجّل بالسعر الذي قُبض به فعلاً'
        : salary.source == SalarySource.carried
            ? 'مُرحَّل من راتب ${monthLabel(salary.fromKey ?? view.month)}'
            : salary.source == SalarySource.expected
                ? 'متوقع بسعر الإعدادات التقديري'
                : 'لم يُسجَّل بعد لهذا الشهر';

    return GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          CardHead(
            title: 'الراتب الشهري',
            hint: hint,
            action: recorded != null
                ? PillButton(
                    label: 'تعديل',
                    small: true,
                    variant: PillVariant.ghost,
                    onPressed: () => openSalarySheet(context, store: store, recorded: recorded),
                  )
                : PillButton(
                    label: 'تسجيل الراتب',
                    small: true,
                    onPressed: () => openSalarySheet(context, store: store, recorded: null),
                  ),
          ),
          if (salary.amount > 0) ...[
            MoneyText(
              value: salary.amount,
              currency: baseCurrency,
              style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 4),
            Text(
              recorded != null
                  ? '${formatMoney(recorded.salaryUsd ?? 0)} دولار بسعر ${formatMoney(recorded.rate ?? 0)} ل.س · ${shortDate(recorded.date)}'
                  : salary.source == SalarySource.carried
                      ? 'يبقى هذا الراتب حتى تسجّل راتب الشهر إن تغيّر'
                      : '${formatMoney(settings.salaryUsd)} دولار × ${formatMoney(settings.fxRate)} ل.س (تقديري)',
              style: const TextStyle(fontSize: 13, color: AppColors.subtle),
            ),
            const SizedBox(height: 16),
            for (final group in plan.groups) ...[
              Builder(builder: (context) {
                final spent = usage.groups.where((g) => g.key == group.key).toList();
                final s = spent.isEmpty ? null : spent.first;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text.rich(TextSpan(children: [
                              TextSpan(text: group.label, style: const TextStyle(fontWeight: FontWeight.w700)),
                              TextSpan(
                                text: '  ${group.pct.round()}%',
                                style: const TextStyle(fontSize: 12, color: AppColors.subtle),
                              ),
                            ])),
                          ),
                          MoneyText(value: group.amount, currency: baseCurrency, style: const TextStyle(fontSize: 13.5, color: AppColors.ink2)),
                        ],
                      ),
                      const SizedBox(height: 8),
                      AppProgressBar(
                        value: s?.usedPct ?? 0,
                        tone: _toneForState(s?.state ?? ItemState.none),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'صُرف ${formatMoney(s?.spent ?? 0)} · المتبقي ${formatMoney(s?.remaining ?? group.amount)}',
                        style: const TextStyle(fontSize: 12, color: AppColors.subtle),
                      ),
                    ],
                  ),
                );
              }),
            ],
            if (plan.unallocatedPct != 0)
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.savings.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  'مجموع نسب الخطة ${plan.totalPct.round()}% وليس 100%. عدّلها من الإعدادات.',
                  style: const TextStyle(fontSize: 12, color: AppColors.savings),
                ),
              ),
          ] else
            const Text(
              'أدخل الراتب بالدولار وسعر القبض الفعلي، وسيُقسَّم تلقائياً حسب الاحتياجات والرغبات والادخار.',
              style: TextStyle(fontSize: 13, color: AppColors.subtle),
            ),
        ],
      ),
    );
  }
}

Tone _toneForState(ItemState state) {
  switch (state) {
    case ItemState.over:
      return Tone.over;
    case ItemState.danger:
      return Tone.danger;
    case ItemState.warn:
      return Tone.warn;
    case ItemState.ok:
      return Tone.ok;
    case ItemState.none:
      return Tone.neutral;
  }
}

/// ميزانية الصرف: سقف الاحتياجات والرغبات، وما صُرف منه، والمسموح يومياً
class BudgetCard extends StatelessWidget {
  const BudgetCard({super.key, required this.view});

  final FinanceView view;

  @override
  Widget build(BuildContext context) {
    final budget = view.budget;
    final mp = view.monthPlan;
    final plan = view.budgetPlan;
    final stats = view.stats;

    return GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          CardHead(
            title: 'ميزانية الصرف',
            hint: budget > 0 ? '${plan.spendPct.round()}% من الراتب للاحتياجات والرغبات' : 'تظهر بعد تسجيل الراتب',
          ),
          if (budget <= 0)
            const Text('سجّل الراتب ليُحسب سقف الصرف والمسموح يومياً.',
                style: TextStyle(fontSize: 13, color: AppColors.subtle))
          else ...[
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('صُرف هذا الشهر', style: TextStyle(fontSize: 12, color: AppColors.subtle)),
                      const SizedBox(height: 4),
                      MoneyText(value: stats.expense, currency: baseCurrency, style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w800)),
                    ],
                  ),
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    const Text('من الميزانية', style: TextStyle(fontSize: 12, color: AppColors.subtle)),
                    const SizedBox(height: 4),
                    MoneyText(value: budget, currency: baseCurrency, style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: AppColors.ink2)),
                  ],
                ),
              ],
            ),
            const SizedBox(height: 14),
            AppProgressBar(value: mp.usedPct ?? 0, tone: toneForPct(mp.usedPct)),
            const SizedBox(height: 16),
            Row(
              children: [
                Expanded(child: _Stat(label: 'المتبقي', value: mp.remainingBudget)),
                const SizedBox(width: 8),
                Expanded(child: _Stat(label: 'المسموح يومياً', value: mp.dailyAllowance)),
                const SizedBox(width: 8),
                Expanded(child: _Stat(label: 'المتوقع بالنهاية', value: mp.projected)),
              ],
            ),
            const SizedBox(height: 12),
            Text(
              'المسموح يومياً = الميزانية ÷ ${mp.daysInMonth} يوماً من أيام الشهر كاملة.\n'
              'الادخار المستهدف ${formatMoney(plan.savingsAmount)} ${baseCurrency}، والمحقق ${formatMoney(stats.saved)}.',
              style: const TextStyle(fontSize: 12, height: 1.6, color: AppColors.subtle),
            ),
          ],
        ],
      ),
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({required this.label, required this.value});

  final String label;
  final double? value;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(color: Colors.black.withValues(alpha: 0.2), borderRadius: BorderRadius.circular(14)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 11, color: AppColors.subtle)),
          const SizedBox(height: 4),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: AlignmentDirectional.centerStart,
            child: value == null
                ? const Text('—', style: TextStyle(fontWeight: FontWeight.w700))
                : MoneyText(value: value!, style: const TextStyle(fontWeight: FontWeight.w700)),
          ),
        ],
      ),
    );
  }
}

/// آخر خمس عمليات في الشهر، وتفتح كل واحدة للتعديل
class RecentCard extends StatelessWidget {
  const RecentCard({super.key, required this.month, required this.recent});

  final String month;
  final List<Transaction> recent;

  @override
  Widget build(BuildContext context) {
    final store = context.read<FinanceStore>();
    return GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          CardHead(
            title: 'آخر العمليات',
            hint: monthLabel(month),
          ),
          if (recent.isEmpty)
            const EmptyStateBox(message: 'لا توجد عمليات في هذا الشهر بعد.')
          else
            for (final tx in recent)
              TransactionRow(tx: tx, onTap: () => openEntry(context, store, tx)),
        ],
      ),
    );
  }
}

/// المصاريف مقسّمة حسب التصنيف، لكل عملة على حدة بنسبة كل تصنيف من مصاريف تلك العملة
class CategoriesCard extends StatelessWidget {
  const CategoriesCard({super.key, required this.view});

  final FinanceView view;

  @override
  Widget build(BuildContext context) {
    final groups = view.breakdown.where((g) => g.categories.isNotEmpty).toList();
    return GlassCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const CardHead(title: 'أكبر التصنيفات', hint: 'مصاريف الشهر حسب التصنيف، لكل عملة على حدة'),
          if (groups.isEmpty)
            const EmptyStateBox(message: 'لا توجد مصاريف في هذا الشهر بعد.')
          else
            for (final group in groups) ...[
              Text(group.currency, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppColors.ink2)),
              const SizedBox(height: 10),
              for (final category in group.categories.take(6)) ...[
                Row(
                  children: [
                    Expanded(child: Text(category.name, style: const TextStyle(fontWeight: FontWeight.w600))),
                    MoneyText(value: category.amount, currency: group.currency, style: const TextStyle(color: AppColors.ink2, fontSize: 13)),
                  ],
                ),
                const SizedBox(height: 6),
                AppProgressBar(value: category.pct, tone: Tone.brand, height: 7),
                const SizedBox(height: 12),
              ],
              const SizedBox(height: 8),
            ],
        ],
      ),
    );
  }
}
