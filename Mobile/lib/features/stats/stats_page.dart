// الإحصاءات: بنود الخطة، والتوزيع، والتصنيفات، ومتابعة الأشهر، والمقارنة بالشهر السابق، والمقتنيات.
// ترجمة لـ StatsPage.tsx باستخدام fl_chart بدل Recharts.
import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import '../../domain/compare.dart';
import '../../domain/finance.dart';
import '../../domain/models.dart';
import '../../domain/view.dart';
import '../../state/finance_store.dart';
import '../../ui/theme.dart';
import '../../ui/widgets.dart';
import '../common/format.dart';
import '../common/month_bar.dart';

const List<Color> _palette = [
  Color(0xFF34D399),
  Color(0xFF38BDF8),
  Color(0xFFFBBF24),
  Color(0xFFFB923C),
  Color(0xFFFB7185),
  Color(0xFFA7F3D0),
  Color(0xFF7DD3FC),
  Color(0xFFFDE68A),
];

const Map<ItemState, String> _stateLabel = {
  ItemState.none: 'بلا مخصص',
  ItemState.ok: 'ضمن الحد',
  ItemState.warn: 'اقتربت',
  ItemState.danger: 'قريب من الحد',
  ItemState.over: 'تجاوزت',
};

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

Color _alertColor(AlertLevel level) {
  switch (level) {
    case AlertLevel.danger:
      return AppColors.over;
    case AlertLevel.warn:
      return AppColors.savings;
    case AlertLevel.info:
      return AppColors.lent;
    case AlertLevel.ok:
      return AppColors.brand400;
  }
}

/// تسمية قصيرة للمحور السيني: الشهر والسنة المختصرة، مثل 12/26
String _axisMonth(String key) {
  final parts = key.split('-');
  return '${int.parse(parts[1])}/${parts[0].substring(2)}';
}

class StatsPage extends StatefulWidget {
  const StatsPage({super.key});

  @override
  State<StatsPage> createState() => _StatsPageState();
}

class _StatsPageState extends State<StatsPage> {
  /// العملة المعروضة في متابعة الأشهر والمقارنة. الليرة افتراضياً
  String _currency = baseCurrency;

  @override
  Widget build(BuildContext context) {
    final store = context.watch<FinanceStore>();
    final view = store.view;

    CurrencyHistory? selected;
    for (final h in view.history) {
      if (h.currency == _currency) selected = h;
    }
    selected ??= view.history.isNotEmpty ? view.history.first : null;

    final withCategories = view.breakdown.where((g) => g.categories.isNotEmpty).toList();
    final currencyOptions = view.history.map((h) => h.currency).toList();
    final advice = adviceFor(view.stats);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const MonthBar(),
        const SizedBox(height: 16),
        for (final alert in view.alerts) ...[
          _AlertCard(alert: alert),
          const SizedBox(height: 8),
        ],
        const SizedBox(height: 8),
        _PlanUsageSection(view: view),
        const SizedBox(height: 16),
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const CardHead(title: 'توزيع الدخل', hint: 'كيف توزّعت أموال الشهر'),
              const SizedBox(height: 14),
              _AllocationBar(view: view),
            ],
          ),
        ),
        const SizedBox(height: 16),
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const CardHead(title: 'نصائح', hint: 'مبنية على أرقام هذا الشهر'),
              const SizedBox(height: 14),
              if (advice.isEmpty)
                const Text('سجّل الدخل والمصاريف لتظهر النصائح.',
                    style: TextStyle(fontSize: 13, color: AppColors.subtle))
              else
                for (final tip in advice)
                  Container(
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 11),
                    decoration: BoxDecoration(
                      color: Colors.black.withValues(alpha: 0.2),
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Text(tip, style: const TextStyle(fontSize: 13, height: 1.6, color: AppColors.ink2)),
                  ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const CardHead(title: 'المصاريف حسب التصنيف', hint: 'أكبر ثمانية تصنيفات، لكل عملة على حدة'),
              const SizedBox(height: 14),
              if (withCategories.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 24),
                  child: Text('لا توجد مصاريف في هذا الشهر بعد.',
                      textAlign: TextAlign.center, style: TextStyle(fontSize: 13, color: AppColors.subtle)),
                )
              else
                for (final group in withCategories) ...[
                  Text(group.currency,
                      style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: AppColors.ink2)),
                  const SizedBox(height: 10),
                  _CategoryDonut(categories: group.categories, currency: group.currency),
                  const SizedBox(height: 18),
                ],
            ],
          ),
        ),
        const SizedBox(height: 16),
        if (currencyOptions.length > 1) ...[
          _ChipRow(children: [
            for (final c in currencyOptions)
              ChoiceChipBox(
                label: c,
                selected: _currency == c,
                onTap: () => setState(() => _currency = c),
              ),
          ]),
          const SizedBox(height: 16),
        ],
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const CardHead(
                title: 'متابعة الأشهر',
                hint: 'الدخل والمصاريف والمدخرات، والمتبقي بنهاية كل شهر يُرحَّل إلى الذي بعده',
              ),
              const SizedBox(height: 14),
              if (selected != null) _HistorySection(history: selected) else const SizedBox.shrink(),
            ],
          ),
        ),
        const SizedBox(height: 16),
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              CardHead(title: 'مقارنة بالشهر السابق', hint: 'أكبر التصنيفات وفرق كل واحد بـ$_currency'),
              const SizedBox(height: 14),
              _CompareTable(
                transactions: store.transactions,
                currency: _currency,
                month: view.month,
                prevKey: view.prevKey,
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const CardHead(title: 'المقتنيات', hint: 'ما ادخرته بالعملات الأخرى'),
              const SizedBox(height: 14),
              _Holdings(view: view),
            ],
          ),
        ),
      ],
    );
  }
}

class _ChipRow extends StatelessWidget {
  const _ChipRow({required this.children});

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: [
          for (final child in children) ...[
            child,
            const SizedBox(width: 8),
          ],
        ],
      ),
    );
  }
}

class _AlertCard extends StatelessWidget {
  const _AlertCard({required this.alert});

  final Alert alert;

  @override
  Widget build(BuildContext context) {
    final color = _alertColor(alert.level);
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

class _PlanUsageSection extends StatelessWidget {
  const _PlanUsageSection({required this.view});

  final FinanceView view;

  @override
  Widget build(BuildContext context) {
    if (view.budget <= 0) {
      return const GlassCard(
        child: Text('سجّل الراتب ليظهر توزيعه على البنود وما صُرف من كل بند.',
            style: TextStyle(fontSize: 13, color: AppColors.subtle)),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final group in view.usage.groups) ...[
          GlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(
                      child: CardHead(
                        title: group.label,
                        hint: 'مخصص ${formatMoney(group.amount)} ل.س',
                      ),
                    ),
                    const SizedBox(width: 8),
                    StatusPill(tone: _toneForState(group.state), label: _stateLabel[group.state] ?? ''),
                  ],
                ),
                const SizedBox(height: 12),
                AppProgressBar(value: group.usedPct ?? 0, tone: _toneForState(group.state)),
                const SizedBox(height: 14),
                for (final item in view.usage.items.where((i) => i.group == group.key))
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text.rich(TextSpan(
                                style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                                children: [
                                  TextSpan(text: item.key),
                                  TextSpan(
                                    text: '  ${_pctText(item.pct)}%',
                                    style: const TextStyle(fontSize: 11, color: AppColors.subtle),
                                  ),
                                ],
                              )),
                            ),
                            Text(
                              '${formatMoney(item.spent)} / ${formatMoney(item.amount)}',
                              textDirection: TextDirection.ltr,
                              style: const TextStyle(fontSize: 12, color: AppColors.ink2),
                            ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        AppProgressBar(value: item.usedPct ?? 0, tone: _toneForState(item.state), height: 6),
                      ],
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 12),
        ],
        if (view.usage.unplanned > 0)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4),
            child: Row(
              children: [
                const Text('مصاريف خارج الخطة هذا الشهر: ',
                    style: TextStyle(fontSize: 12, color: AppColors.subtle)),
                MoneyText(value: view.usage.unplanned, currency: baseCurrency,
                    style: const TextStyle(fontSize: 12, color: AppColors.ink2)),
              ],
            ),
          ),
      ],
    );
  }
}

String _pctText(double value) => value == value.roundToDouble() ? value.toInt().toString() : value.toStringAsFixed(1);

class _AllocationBar extends StatelessWidget {
  const _AllocationBar({required this.view});

  final FinanceView view;

  @override
  Widget build(BuildContext context) {
    final alloc = view.allocation;
    if (alloc == null) {
      return const Text('سجّل دخل الشهر لتظهر نسب التوزيع.',
          style: TextStyle(fontSize: 13, color: AppColors.subtle));
    }

    final segments = [
      (label: 'مصاريف', pct: alloc.spentPct, value: view.stats.expense, bar: AppColors.expense, text: AppColors.expense),
      (label: 'مدخرات', pct: alloc.savedPct, value: view.stats.saved, bar: AppColors.savings, text: AppColors.savings),
      (label: 'متبقٍ', pct: alloc.restPct, value: view.stats.remaining, bar: AppColors.brand400, text: AppColors.brand200),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(999),
          child: Container(
            height: 16,
            color: Colors.black.withValues(alpha: 0.35),
            child: LayoutBuilder(
              builder: (context, constraints) => Row(
                children: [
                  for (final s in segments)
                    if (s.pct > 0)
                      Container(
                        width: constraints.maxWidth * (s.pct.clamp(0, 100) / 100),
                        height: 16,
                        color: s.bar,
                      ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            for (final s in segments) ...[
              Expanded(
                child: Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: Colors.black.withValues(alpha: 0.2),
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(s.label, style: const TextStyle(fontSize: 12, color: AppColors.subtle)),
                      const SizedBox(height: 4),
                      Text('${s.pct.round()}%',
                          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800, color: s.text)),
                      const SizedBox(height: 2),
                      FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: AlignmentDirectional.centerStart,
                        child: MoneyText(value: s.value, currency: baseCurrency,
                            style: const TextStyle(fontSize: 12, color: AppColors.ink2)),
                      ),
                    ],
                  ),
                ),
              ),
              if (s != segments.last) const SizedBox(width: 8),
            ],
          ],
        ),
      ],
    );
  }
}

/// توزيع مصاريف عملة واحدة على تصنيفاتها، بقيمها بتلك العملة
class _CategoryDonut extends StatelessWidget {
  const _CategoryDonut({required this.categories, required this.currency});

  final List<CategoryTotal> categories;
  final String currency;

  @override
  Widget build(BuildContext context) {
    final top = categories.take(8).toList();
    final total = top.fold<double>(0, (sum, c) => sum + c.amount);

    final sections = [
      for (var i = 0; i < top.length; i++)
        PieChartSectionData(
          value: top[i].amount,
          color: _palette[i % _palette.length],
          radius: 34,
          title: '',
          showTitle: false,
        ),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SizedBox(
          height: 220,
          child: Stack(
            alignment: Alignment.center,
            children: [
              PieChart(PieChartData(
                sections: sections,
                centerSpaceRadius: 70,
                sectionsSpace: 2,
              )),
              Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Text('الإجمالي', style: TextStyle(fontSize: 12, color: AppColors.subtle)),
                  const SizedBox(height: 2),
                  Text(
                    '${formatMoney(total)} $currency',
                    textDirection: TextDirection.ltr,
                    style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                  ),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        for (var i = 0; i < top.length; i++)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Row(
              children: [
                Container(
                  width: 10,
                  height: 10,
                  decoration: BoxDecoration(color: _palette[i % _palette.length], shape: BoxShape.circle),
                ),
                const SizedBox(width: 10),
                Expanded(child: Text(top[i].name, maxLines: 1, overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 13))),
                Text.rich(
                  TextSpan(
                    style: const TextStyle(fontSize: 13, color: AppColors.ink2),
                    children: [
                      TextSpan(text: formatMoney(top[i].amount)),
                      TextSpan(
                        text: ' (${top[i].pct.round()}%)',
                        style: const TextStyle(color: AppColors.muted),
                      ),
                    ],
                  ),
                  textDirection: TextDirection.ltr,
                ),
              ],
            ),
          ),
      ],
    );
  }
}

/// متابعة عملة عبر اثني عشر شهراً: رسم للحركة، ورسم للمتبقي بنهاية كل شهر، وجدول يُظهر المرحّل والمتبقي
class _HistorySection extends StatelessWidget {
  const _HistorySection({required this.history});

  final CurrencyHistory history;

  @override
  Widget build(BuildContext context) {
    final currency = history.currency;
    final months = history.months;
    final hasData = months.any((m) => m.isActive);
    if (!hasData) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 24),
        child: Text('لا توجد بيانات كافية بعد.',
            textAlign: TextAlign.center, style: TextStyle(fontSize: 13, color: AppColors.subtle)),
      );
    }

    final compact = NumberFormat.compact(locale: 'en');
    final labelStyle = const TextStyle(fontSize: 10, color: AppColors.subtle);
    final maxFlow = months.fold<double>(0, (m, l) {
      final values = [l.income, l.expense, l.savingsIn - l.savingsOut];
      return values.fold<double>(m, (acc, v) => v.abs() > acc ? v.abs() : acc);
    });

    final groups = [
      for (var i = 0; i < months.length; i++)
        BarChartGroupData(
          x: i,
          barRods: [
            BarChartRodData(toY: months[i].income, color: AppColors.income, width: 5, borderRadius: BorderRadius.circular(3)),
            BarChartRodData(toY: months[i].expense, color: AppColors.expense, width: 5, borderRadius: BorderRadius.circular(3)),
            BarChartRodData(
                toY: months[i].savingsIn - months[i].savingsOut,
                color: AppColors.savings,
                width: 5,
                borderRadius: BorderRadius.circular(3)),
          ],
        ),
    ];

    final closingSpots = [
      for (var i = 0; i < months.length; i++) FlSpot(i.toDouble(), months[i].closing),
    ];

    FlTitlesData titles(String Function(int) bottomLabel) => FlTitlesData(
          topTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
          rightTitles: const AxisTitles(sideTitles: SideTitles(showTitles: false)),
          leftTitles: AxisTitles(
            sideTitles: SideTitles(
              showTitles: true,
              reservedSize: 48,
              getTitlesWidget: (value, meta) => Text(compact.format(value), style: labelStyle),
            ),
          ),
          bottomTitles: AxisTitles(
            sideTitles: SideTitles(
              showTitles: true,
              reservedSize: 22,
              getTitlesWidget: (value, meta) {
                final i = value.toInt();
                if (i < 0 || i >= months.length || value != i.toDouble()) return const SizedBox.shrink();
                return Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(bottomLabel(i), style: labelStyle),
                );
              },
            ),
          ),
        );

    final gridData = FlGridData(
      drawVerticalLine: false,
      getDrawingHorizontalLine: (_) => const FlLine(color: Colors.white10, strokeWidth: 1),
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text('كل الأرقام بـ$currency، ولا تُدمج مع عملة أخرى.',
            style: const TextStyle(fontSize: 12, color: AppColors.subtle)),
        const SizedBox(height: 10),
        const Wrap(
          spacing: 12,
          runSpacing: 6,
          children: [
            _LegendDot(color: AppColors.income, label: 'الدخل'),
            _LegendDot(color: AppColors.expense, label: 'المصاريف'),
            _LegendDot(color: AppColors.savings, label: 'المدخرات'),
          ],
        ),
        const SizedBox(height: 8),
        SizedBox(
          height: 200,
          child: BarChart(BarChartData(
            maxY: maxFlow == 0 ? 1 : maxFlow * 1.15,
            minY: 0,
            barGroups: groups,
            gridData: gridData,
            borderData: FlBorderData(show: false),
            titlesData: titles((i) => _axisMonth(months[i].key)),
          )),
        ),
        const SizedBox(height: 16),
        const _LegendDot(color: Color(0xFF7DD3FC), label: 'المتبقي بنهاية الشهر'),
        const SizedBox(height: 8),
        SizedBox(
          height: 160,
          child: LineChart(LineChartData(
            gridData: gridData,
            borderData: FlBorderData(show: false),
            titlesData: titles((i) => _axisMonth(months[i].key)),
            lineBarsData: [
              LineChartBarData(
                spots: closingSpots,
                isCurved: true,
                color: const Color(0xFF7DD3FC),
                barWidth: 2.5,
                dotData: const FlDotData(show: true),
              ),
            ],
          )),
        ),
        const SizedBox(height: 16),
        _HistoryTable(months: months.reversed.toList()),
      ],
    );
  }
}

class _LegendDot extends StatelessWidget {
  const _LegendDot({required this.color, required this.label});

  final Color color;
  final String label;

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(width: 10, height: 10, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
        const SizedBox(width: 6),
        Text(label, style: const TextStyle(fontSize: 12, color: AppColors.ink2)),
      ],
    );
  }
}

class _HistoryTable extends StatelessWidget {
  const _HistoryTable({required this.months});

  final List<CashLedger> months;

  @override
  Widget build(BuildContext context) {
    const head = TextStyle(fontSize: 11, color: AppColors.subtle);
    Widget cell(String text, {Color color = AppColors.ink2, bool bold = false, TextAlign align = TextAlign.end}) =>
        Text(
          text,
          textAlign: align,
          textDirection: TextDirection.ltr,
          style: TextStyle(fontSize: 12, color: color, fontWeight: bold ? FontWeight.w700 : FontWeight.w400),
        );

    return Column(
      children: [
        Row(
          children: [
            const Expanded(flex: 3, child: Text('الشهر', style: head)),
            Expanded(flex: 3, child: Text('المرحّل', textAlign: TextAlign.end, style: head)),
            Expanded(flex: 3, child: Text('الدخل', textAlign: TextAlign.end, style: head)),
            Expanded(flex: 3, child: Text('المصاريف', textAlign: TextAlign.end, style: head)),
            Expanded(flex: 3, child: Text('المدخرات', textAlign: TextAlign.end, style: head)),
            Expanded(flex: 3, child: Text('المتبقي', textAlign: TextAlign.end, style: head)),
          ],
        ),
        for (final m in months)
          Container(
            padding: const EdgeInsets.symmetric(vertical: 8),
            decoration: const BoxDecoration(border: Border(top: BorderSide(color: Colors.white10))),
            child: Row(
              children: [
                Expanded(flex: 3, child: Text(monthLabel(m.key), style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600))),
                Expanded(flex: 3, child: cell(formatMoney(m.opening))),
                Expanded(flex: 3, child: cell(formatMoney(m.income), color: AppColors.income)),
                Expanded(flex: 3, child: cell(formatMoney(m.expense), color: AppColors.expense)),
                Expanded(flex: 3, child: cell(formatMoney(m.savingsIn - m.savingsOut), color: AppColors.savings)),
                Expanded(
                  flex: 3,
                  child: cell(
                    formatMoney(m.closing),
                    color: m.closing < 0 ? AppColors.over : AppColors.brand200,
                    bold: true,
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

/// مقارنة تصنيفات المصاريف بين الشهر وسابقه، بعملة واحدة وبقيمها الأصلية
class _CompareTable extends StatelessWidget {
  const _CompareTable({
    required this.transactions,
    required this.currency,
    required this.month,
    required this.prevKey,
  });

  final List<Transaction> transactions;
  final String currency;
  final String month;
  final String prevKey;

  @override
  Widget build(BuildContext context) {
    final rows = compareCategories(transactions, month, prevKey, currency, limit: 8);
    if (rows.isEmpty) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 20),
        child: Text('لا توجد مصاريف للمقارنة.',
            textAlign: TextAlign.center, style: TextStyle(fontSize: 13, color: AppColors.subtle)),
      );
    }

    const head = TextStyle(fontSize: 11, color: AppColors.subtle);
    return Column(
      children: [
        const Row(
          children: [
            Expanded(flex: 4, child: Text('التصنيف', style: head)),
            Expanded(flex: 3, child: Text('السابق', textAlign: TextAlign.end, style: head)),
            Expanded(flex: 3, child: Text('هذا الشهر', textAlign: TextAlign.end, style: head)),
            Expanded(flex: 3, child: Text('الفرق', textAlign: TextAlign.end, style: head)),
          ],
        ),
        for (final row in rows)
          Container(
            padding: const EdgeInsets.symmetric(vertical: 9),
            decoration: const BoxDecoration(border: Border(top: BorderSide(color: Colors.white10))),
            child: Row(
              children: [
                Expanded(flex: 4, child: Text(row.name, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600))),
                Expanded(
                  flex: 3,
                  child: Text(formatMoney(row.previous),
                      textAlign: TextAlign.end, style: const TextStyle(fontSize: 12, color: AppColors.ink2)),
                ),
                Expanded(
                  flex: 3,
                  child: Text(formatMoney(row.current),
                      textAlign: TextAlign.end, style: const TextStyle(fontSize: 12)),
                ),
                Expanded(
                  flex: 3,
                  child: Text(
                    row.pct == null
                        ? '—'
                        : '${row.diff > 0 ? '▲' : (row.diff < 0 ? '▼' : '•')} ${formatMoney(row.diff.abs())}',
                    textAlign: TextAlign.end,
                    textDirection: TextDirection.ltr,
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: row.diff > 0
                          ? AppColors.rose300
                          : (row.diff < 0 ? AppColors.brand300 : AppColors.muted),
                    ),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

class _Holdings extends StatelessWidget {
  const _Holdings({required this.view});

  final FinanceView view;

  @override
  Widget build(BuildContext context) {
    final entries = view.holdings.entries.toList();
    if (entries.isEmpty) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 16),
        child: Text('عند تصريف مبلغ ادخار إلى عملة أخرى تظهر مقتنياتك هنا.',
            textAlign: TextAlign.center, style: TextStyle(fontSize: 13, color: AppColors.subtle)),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final e in entries)
          Container(
            margin: const EdgeInsets.only(bottom: 8),
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Colors.black.withValues(alpha: 0.2),
              borderRadius: BorderRadius.circular(16),
            ),
            child: Row(
              children: [
                Expanded(child: Text(e.key, style: const TextStyle(fontWeight: FontWeight.w700))),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    Text(formatMoney(e.value),
                        textDirection: TextDirection.ltr,
                        style: const TextStyle(fontWeight: FontWeight.w800)),
                    Builder(builder: (_) {
                      final value = toBase(e.value, e.key, view.settings.fxRate);
                      return Text(
                        value != null ? '≈ ${formatMoney(value)} ل.س' : 'غير مُقيَّم',
                        textDirection: TextDirection.ltr,
                        style: const TextStyle(fontSize: 11, color: AppColors.subtle),
                      );
                    }),
                  ],
                ),
              ],
            ),
          ),
        const SizedBox(height: 4),
        Row(
          children: [
            const Text('إجمالي المقتنيات المُقيَّمة: ', style: TextStyle(fontSize: 13, color: AppColors.ink2)),
            MoneyText(value: view.holdingsTotal, currency: baseCurrency, style: const TextStyle(fontSize: 13)),
          ],
        ),
      ],
    );
  }
}
