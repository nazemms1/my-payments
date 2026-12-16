// صفحة العمليات: ملخص الشهر، والمخصصات، والبحث، وتصفية النوع والعملة، والعمليات مجمعة حسب اليوم.
// ترجمة لـ TransactionsPage.tsx. على الجوال تتكدس الأقسام بالترتيب نفسه.
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../domain/arabic.dart';
import '../../domain/finance.dart';
import '../../domain/items.dart';
import '../../domain/models.dart';
import '../../state/finance_store.dart';
import '../../ui/theme.dart';
import '../../ui/widgets.dart';
import '../common/format.dart';
import '../common/month_bar.dart';
import '../common/open_entry.dart';
import 'transaction_row.dart';
import 'transaction_sheet.dart';

class _Filter {
  const _Filter(this.key, this.label);
  final String key;
  final String label;
}

const List<_Filter> _filters = [
  _Filter('all', 'الكل'),
  _Filter('expense', 'مصروف'),
  _Filter('income', 'دخل'),
  _Filter('exchange', 'صرف'),
  _Filter('savings', 'مدخرات'),
  _Filter('debt', 'ديون'),
];

/// الديون تُعرض في تبويب الديون فقط، ولا تُحسب ضمن الدخل أو المصروف
bool _matchesFilter(Transaction tx, String filter) {
  if (filter == 'all') return true;
  if (filter == 'debt') return tx.isDebt;
  return tx.type.name == filter && !tx.isDebt;
}

String _plainNumber(double n) => n == n.roundToDouble() ? n.toInt().toString() : n.toString();

String _searchText(Transaction tx) {
  return normalizeArabic([
    tx.note,
    tx.category,
    tx.item ?? '',
    tx.currency,
    tx.toCurrency ?? '',
    _plainNumber(tx.amount),
    tx.isSalary ? 'راتب' : '',
  ].join(' ')).toLowerCase();
}

/// عملية تنتمي إلى المخصص بمفتاحه: مصروف يحمل اسمه
bool _inItem(Transaction tx, String key) {
  return tx.type == TxType.expense && !tx.isDebt && tx.item != null && itemKey(tx.item!) == key;
}

String _plural(int n, String one, String many) => n == 1 ? one : many;

class _DayGroup {
  _DayGroup(this.label);
  final String label;
  final List<Transaction> items = [];
}

class TransactionsPage extends StatefulWidget {
  const TransactionsPage({super.key});

  @override
  State<TransactionsPage> createState() => _TransactionsPageState();
}

class _TransactionsPageState extends State<TransactionsPage> {
  String _filter = 'all';
  String _query = '';
  /// مفتاح المخصص المختار، أو null لعرض كل العمليات
  String? _itemFilter;
  /// العملة المختارة للتصفية، أو null لعرض كل العملات
  String? _currencyFilter;
  final _search = TextEditingController();

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  void _toggleItem(String key) => setState(() => _itemFilter = _itemFilter == key ? null : key);

  @override
  Widget build(BuildContext context) {
    final store = context.watch<FinanceStore>();
    final view = store.view;
    final month = store.month;
    final transactions = store.transactions;
    final fxRate = view.settings.fxRate;

    final currencyOptions = {for (final t in transactions) t.currency}.toList()..sort(compareCurrencies);

    // المخصصات من كل الأشهر، لتُعرض شرائح وإجماليات
    final items = summarizeItems(transactions, month, fxRate);
    final recentItems = items.values.toList()..sort((a, b) => b.lastDate.compareTo(a.lastDate));
    final activeItem = _itemFilter == null ? null : items[_itemFilter];

    // عدد عمليات كل تبويب، مع اختيار مخصص تُحسب على عملياته وحدها
    final counts = {for (final f in _filters) f.key: 0};
    for (final tx in transactions) {
      final inScope = _itemFilter != null ? _inItem(tx, _itemFilter!) : monthKeyOf(tx.date) == month;
      if (!inScope) continue;
      for (final f in _filters) {
        if (_matchesFilter(tx, f.key)) counts[f.key] = counts[f.key]! + 1;
      }
    }

    final needle = normalizeArabic(_query.trim()).toLowerCase();
    final groups = <String, _DayGroup>{};
    for (final tx in transactions) {
      // المخصص المختار يعرض عملياته من كل الأشهر، لأن الهدف متابعة تراكمه
      final inScope = _itemFilter != null ? _inItem(tx, _itemFilter!) : monthKeyOf(tx.date) == month;
      if (!inScope) continue;
      if (!_matchesFilter(tx, _filter)) continue;
      if (_currencyFilter != null && tx.currency != _currencyFilter) continue;
      if (needle.isNotEmpty && !_searchText(tx).contains(needle)) continue;

      final key = toInputDate(tx.date);
      groups.putIfAbsent(key, () => _DayGroup(dayLabel(tx.date, view.today))).items.add(tx);
    }
    final count = groups.values.fold<int>(0, (sum, g) => sum + g.items.length);
    final filtering = needle.isNotEmpty || _filter != 'all' || _currencyFilter != null;

    List<({String currency, double value})> rowsFor(double Function(CurrencyBreakdown) pick) => [
          for (final g in view.breakdown)
            if (pick(g) != 0) (currency: g.currency, value: pick(g)),
        ];

    final scopeText = activeItem != null
        ? 'في مخصص «${activeItem.name}» عبر كل الأشهر'
        : (filtering ? 'مطابقة' : 'في الشهر المعروض');

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const MonthBar(),
        const SizedBox(height: 16),
        const Text('ملخص الشهر، كل عملة على حدة', style: TextStyle(fontSize: 12, color: AppColors.subtle)),
        const SizedBox(height: 8),
        Row(
          children: [
            Expanded(child: _SummaryTile(label: 'الدخل', rows: rowsFor((g) => g.income), color: AppColors.income)),
            const SizedBox(width: 8),
            Expanded(child: _SummaryTile(label: 'المصاريف', rows: rowsFor((g) => g.expense), color: AppColors.expense)),
            const SizedBox(width: 8),
            Expanded(child: _SummaryTile(label: 'المدخرات', rows: rowsFor((g) => g.saved), color: AppColors.savings)),
          ],
        ),
        if (recentItems.isNotEmpty) ...[
          const SizedBox(height: 16),
          const Text('المخصصات', style: TextStyle(fontSize: 12, color: AppColors.subtle)),
          const SizedBox(height: 8),
          _HorizontalChips(children: [
            for (final item in recentItems)
              ChoiceChipBox(
                label: item.name,
                count: item.count,
                selected: _itemFilter == itemKey(item.name),
                onTap: () => _toggleItem(itemKey(item.name)),
              ),
          ]),
        ],
        if (activeItem != null) ...[
          const SizedBox(height: 14),
          GlassCard(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(activeItem.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
                    ),
                    PillButton(
                      label: 'إضافة',
                      small: true,
                      icon: Icons.add,
                      onPressed: () => openTransactionSheet(context,
                          store: store, initialType: TxType.expense, initialItem: activeItem.name),
                    ),
                    const SizedBox(width: 6),
                    PillButton(
                      label: 'إلغاء',
                      small: true,
                      variant: PillVariant.ghost,
                      onPressed: () => setState(() => _itemFilter = null),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: _ItemFigure(
                        label: 'هذا الشهر',
                        amount: activeItem.monthTotal,
                        countText:
                            '${activeItem.monthCount} ${_plural(activeItem.monthCount, 'عملية', 'عمليات')}',
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: _ItemFigure(
                        label: 'كل الأشهر',
                        amount: activeItem.total,
                        countText: '${activeItem.count} ${_plural(activeItem.count, 'عملية', 'عمليات')}',
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
        const SizedBox(height: 16),
        TextField(
          controller: _search,
          onChanged: (v) => setState(() => _query = v),
          style: const TextStyle(fontSize: 15),
          decoration: fieldDecoration(
            hint: 'ابحث بالغرض أو التصنيف أو العملة…',
            suffix: _query.isEmpty
                ? const Icon(Icons.search, size: 18, color: AppColors.subtle)
                : IconButton(
                    tooltip: 'مسح البحث',
                    icon: const Icon(Icons.close, size: 18, color: AppColors.subtle),
                    onPressed: () => setState(() {
                      _search.clear();
                      _query = '';
                    }),
                  ),
          ),
        ),
        if (currencyOptions.length > 1) ...[
          const SizedBox(height: 10),
          _HorizontalChips(children: [
            ChoiceChipBox(
              label: 'كل العملات',
              selected: _currencyFilter == null,
              onTap: () => setState(() => _currencyFilter = null),
            ),
            for (final currency in currencyOptions)
              ChoiceChipBox(
                label: currency,
                selected: _currencyFilter == currency,
                onTap: () => setState(() => _currencyFilter = _currencyFilter == currency ? null : currency),
              ),
          ]),
        ],
        const SizedBox(height: 10),
        _HorizontalChips(children: [
          for (final f in _filters)
            ChoiceChipBox(
              label: f.label,
              count: counts[f.key],
              selected: _filter == f.key,
              onTap: () => setState(() => _filter = f.key),
            ),
        ]),
        const SizedBox(height: 14),
        Text(
          '$count ${_plural(count, 'عملية', 'عمليات')} $scopeText',
          style: const TextStyle(fontSize: 12, color: AppColors.subtle),
        ),
        const SizedBox(height: 10),
        if (groups.isEmpty)
          GlassCard(
            child: filtering
                ? const EmptyStateBox(message: 'لا توجد نتائج مطابقة.')
                : EmptyStateBox(
                    message: 'لا توجد عمليات في هذا الشهر بعد.',
                    action: PillButton(
                      label: 'أضف أول عملية',
                      icon: Icons.add,
                      onPressed: () => openTransactionSheet(context, store: store),
                    ),
                  ),
          )
        else
          for (final entry in groups.entries) ...[
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(entry.value.label,
                      style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600, color: AppColors.ink2)),
                  Text(
                    '${entry.value.items.length} ${_plural(entry.value.items.length, 'عملية', 'عمليات')}',
                    style: const TextStyle(fontSize: 12, color: AppColors.subtle),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 8),
            GlassCard(
              padding: const EdgeInsets.all(8),
              child: Column(
                children: [
                  for (final tx in entry.value.items)
                    TransactionRow(tx: tx, onTap: () => openEntry(context, store, tx)),
                ],
              ),
            ),
            const SizedBox(height: 14),
          ],
      ],
    );
  }
}

/// صف شرائح أفقي قابل للتمرير، لأن الشرائح قد تتجاوز عرض الشاشة
class _HorizontalChips extends StatelessWidget {
  const _HorizontalChips({required this.children});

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

/// خانة ملخص: سطر لكل عملة بقيمتها الأصلية، أو صفر بالليرة إن لم توجد عمليات
class _SummaryTile extends StatelessWidget {
  const _SummaryTile({required this.label, required this.rows, required this.color});

  final String label;
  final List<({String currency, double value})> rows;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final style = TextStyle(fontSize: 14, fontWeight: FontWeight.w800, color: color);
    return GlassCard(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 11, color: AppColors.subtle)),
          const SizedBox(height: 4),
          if (rows.isEmpty)
            FittedBox(
              fit: BoxFit.scaleDown,
              alignment: AlignmentDirectional.centerStart,
              child: MoneyText(value: 0, currency: baseCurrency, style: style),
            )
          else
            for (final row in rows)
              FittedBox(
                fit: BoxFit.scaleDown,
                alignment: AlignmentDirectional.centerStart,
                child: MoneyText(value: row.value, currency: row.currency, style: style),
              ),
        ],
      ),
    );
  }
}

class _ItemFigure extends StatelessWidget {
  const _ItemFigure({required this.label, required this.amount, required this.countText});

  final String label;
  final double amount;
  final String countText;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(color: Colors.black.withValues(alpha: 0.2), borderRadius: BorderRadius.circular(16)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: const TextStyle(fontSize: 12, color: AppColors.subtle)),
          const SizedBox(height: 4),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: AlignmentDirectional.centerStart,
            child: MoneyText(value: amount, currency: baseCurrency,
                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800, color: AppColors.expense)),
          ),
          Text(countText, style: const TextStyle(fontSize: 12, color: AppColors.subtle)),
        ],
      ),
    );
  }
}
