// «أموالي»: ما تملكه الآن بكل عملة، وكشف كامل لكل حركة، وعمليات الصرف. ترجمة لـ MoneyPage.tsx.
// تُفتح شاشةً كاملة من الرئيسية، وتصل إلى المخزن نفسه عبر Provider.
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../domain/finance.dart';
import '../../domain/models.dart';
import '../../domain/view.dart';
import '../../state/finance_store.dart';
import '../../ui/theme.dart';
import '../../ui/widgets.dart';
import '../common/format.dart';
import '../common/open_entry.dart';
import 'adjust_balance_sheet.dart';

const int _pageSize = 30;

const Map<MovementKind, String> _kindLabel = {
  MovementKind.income: 'الدخل',
  MovementKind.expense: 'المصاريف من المحفظة',
  MovementKind.debtIn: 'سداد ديون لك',
  MovementKind.debtOut: 'سداد ديون عليك',
  MovementKind.exchangeIn: 'صرف من عملة أخرى',
  MovementKind.exchangeOut: 'صرف إلى عملة أخرى',
  MovementKind.savingsIn: 'إيداع في المدخرات',
  MovementKind.savingsOut: 'سحب من المدخرات',
  MovementKind.expenseFromSavings: 'مصروف من المدخرات',
  MovementKind.adjustment: 'تسوية الرصيد',
};

/// ترتيب البنود في جدول «من أين وإلى أين»: الداخل أولاً ثم الخارج
const List<MovementKind> _kindOrder = [
  MovementKind.income,
  MovementKind.debtIn,
  MovementKind.exchangeIn,
  MovementKind.savingsOut,
  MovementKind.adjustment,
  MovementKind.expense,
  MovementKind.debtOut,
  MovementKind.exchangeOut,
  MovementKind.savingsIn,
  MovementKind.expenseFromSavings,
];

/// شاشة «أموالي» كاملة، تُفتح من الرئيسية
Future<void> openMoneyScreen(BuildContext context) {
  final store = context.read<FinanceStore>();
  return Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) => ChangeNotifierProvider.value(
        value: store,
        child: const MoneyScreen(),
      ),
    ),
  );
}

class MoneyScreen extends StatelessWidget {
  const MoneyScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        title: const Text('أموالي', style: TextStyle(fontWeight: FontWeight.w800)),
      ),
      body: const SafeArea(
        child: SingleChildScrollView(
          padding: EdgeInsets.fromLTRB(16, 8, 16, 32),
          child: MoneyPage(),
        ),
      ),
    );
  }
}

/// عنوان الحركة في الكشف: الغرض إن وُجد، وإلا اسم نوعها
String _movementTitle(WalletMovement m) {
  final t = m.entry;
  if (t.isSalary) return 'راتب الشهر';
  if (m.kind == MovementKind.exchangeOut) return 'صرف إلى ${t.toCurrency ?? ''}'.trim();
  if (m.kind == MovementKind.exchangeIn) return 'صرف من ${t.currency}';
  if (t.note.isNotEmpty) return t.note;
  final item = t.item;
  if (item != null && item.isNotEmpty) return item;
  return _kindLabel[m.kind] ?? '';
}

class _KindSum {
  double cash = 0;
  double savings = 0;
  int count = 0;
}

class MoneyPage extends StatefulWidget {
  const MoneyPage({super.key});

  @override
  State<MoneyPage> createState() => _MoneyPageState();
}

class _MoneyPageState extends State<MoneyPage> {
  String _selected = baseCurrency;
  int _movementsShown = _pageSize;
  int _exchangesShown = _pageSize;

  @override
  Widget build(BuildContext context) {
    final store = context.watch<FinanceStore>();
    final view = store.view;
    final fx = view.settings.fxRate;

    double toSyp(double value, String currency) => toBase(value, currency, fx) ?? 0;

    var cashTotal = 0.0;
    var savingsTotal = 0.0;
    var owedTotal = 0.0;
    var iOweTotal = 0.0;
    for (final w in view.wallets) {
      cashTotal += toSyp(w.cash, w.currency);
      savingsTotal += toSyp(w.savings, w.currency);
      owedTotal += toSyp(w.owedToMe, w.currency);
      iOweTotal += toSyp(w.iOwe, w.currency);
    }
    final netBase = cashTotal + savingsTotal + owedTotal - iOweTotal;

    final statement = walletStatement(store.transactions, _selected);
    final newestFirst = statement.reversed.toList();

    // مجموع كل نوع حركة بأثره في المحفظة وفي المدخرات، ليتطابق الجدول مع الرصيد
    final sums = <MovementKind, _KindSum>{};
    for (final m in statement) {
      final row = sums.putIfAbsent(m.kind, _KindSum.new);
      row.cash += m.cash;
      row.savings += m.savings;
      row.count += 1;
    }
    final byKind = [
      for (final kind in _kindOrder)
        if (sums[kind] != null) (kind: kind, sum: sums[kind]!),
    ];

    final exchanges = store.transactions.where((t) => t.type == TxType.exchange).toList()
      ..sort((a, b) => b.date.compareTo(a.date));

    WalletView? selectedWallet;
    for (final w in view.wallets) {
      if (w.currency == _selected) selectedWallet = w;
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text('أموالي', style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800)),
        const SizedBox(height: 2),
        const Text('ما بيدك الآن، وأين ذهب كل مبلغ، وكل عملة بقيمتها الأصلية',
            style: TextStyle(fontSize: 12, color: AppColors.subtle)),
        const SizedBox(height: 16),
        HeroCardBox(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('ما تملكه الآن، تقديراً بالليرة', style: TextStyle(fontSize: 13, color: AppColors.subtle)),
              const SizedBox(height: 4),
              FittedBox(
                fit: BoxFit.scaleDown,
                alignment: AlignmentDirectional.centerStart,
                child: MoneyText(
                  value: netBase,
                  currency: baseCurrency,
                  style: TextStyle(
                    fontSize: 32,
                    fontWeight: FontWeight.w800,
                    color: netBase < 0 ? AppColors.over : AppColors.brand200,
                  ),
                ),
              ),
              const SizedBox(height: 14),
              Row(children: [
                Expanded(child: _Stat(label: 'في المحفظة', value: cashTotal)),
                const SizedBox(width: 8),
                Expanded(child: _Stat(label: 'في المدخرات', value: savingsTotal)),
              ]),
              const SizedBox(height: 8),
              Row(children: [
                Expanded(child: _Stat(label: 'ديون لك', value: owedTotal, color: AppColors.lent)),
                const SizedBox(width: 8),
                Expanded(child: _Stat(label: 'ديون عليك', value: iOweTotal, color: AppColors.borrowed)),
              ]),
              const SizedBox(height: 12),
              Text(
                'التقدير بسعر ${formatMoney(fx)} ل.س للدولار. الأرقام الأصلية في البطاقات أدناه.'
                '${view.unvaluedHoldings.isNotEmpty ? ' أصول لم تُقيَّم بالليرة: ${view.unvaluedHoldings.join('، ')}.' : ''}',
                style: const TextStyle(fontSize: 12, height: 1.6, color: AppColors.subtle),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        for (final wallet in view.wallets) ...[
          _WalletCard(
            wallet: wallet,
            estimate: wallet.currency == baseCurrency ? null : toSyp(wallet.cash + wallet.savings, wallet.currency),
            onAdjust: () => openAdjustBalanceSheet(
              context,
              store: store,
              currency: wallet.currency,
              recordedCash: wallet.cash,
              recordedSavings: wallet.savings,
            ),
          ),
          const SizedBox(height: 12),
        ],
        const SizedBox(height: 4),
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const CardHead(title: 'كشف الحركات', hint: 'كل حركة بأثرها في المحفظة والمدخرات، والرصيد بعدها'),
              const SizedBox(height: 14),
              _HorizontalChips(children: [
                for (final w in view.wallets)
                  ChoiceChipBox(
                    label: w.currency,
                    selected: _selected == w.currency,
                    onTap: () => setState(() {
                      _selected = w.currency;
                      _movementsShown = _pageSize;
                    }),
                  ),
              ]),
              const SizedBox(height: 14),
              if (statement.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 24),
                  child: Text('لا توجد حركات بهذه العملة بعد.',
                      textAlign: TextAlign.center, style: TextStyle(fontSize: 13, color: AppColors.subtle)),
                )
              else ...[
                _KindTable(
                  currency: _selected,
                  rows: byKind,
                  walletCash: selectedWallet?.cash ?? 0,
                  walletSavings: selectedWallet?.savings ?? 0,
                ),
                const SizedBox(height: 12),
                for (final m in newestFirst.take(_movementsShown))
                  _MovementTile(
                    movement: m,
                    today: view.today,
                    onTap: () => openEntry(context, store, m.entry),
                  ),
                if (newestFirst.length > _movementsShown)
                  Center(
                    child: PillButton(
                      label: 'عرض المزيد (${newestFirst.length - _movementsShown} حركة)',
                      variant: PillVariant.ghost,
                      onPressed: () => setState(() => _movementsShown += _pageSize),
                    ),
                  ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 16),
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const CardHead(title: 'عمليات الصرف', hint: 'كل تحويل بين عملتين، بالمبلغ الذي دفعته والذي استلمته'),
              const SizedBox(height: 12),
              if (exchanges.isEmpty)
                const Padding(
                  padding: EdgeInsets.symmetric(vertical: 24),
                  child: Text('لا توجد عمليات صرف بعد.',
                      textAlign: TextAlign.center, style: TextStyle(fontSize: 13, color: AppColors.subtle)),
                )
              else ...[
                for (final t in exchanges.take(_exchangesShown))
                  _ExchangeTile(
                    tx: t,
                    price: exchangeRate(t.amount, t.currency, t.toAmount ?? 0, t.toCurrency ?? ''),
                    today: view.today,
                    onTap: () => openEntry(context, store, t),
                  ),
                if (exchanges.length > _exchangesShown)
                  Center(
                    child: PillButton(
                      label: 'عرض المزيد (${exchanges.length - _exchangesShown} عملية)',
                      variant: PillVariant.ghost,
                      onPressed: () => setState(() => _exchangesShown += _pageSize),
                    ),
                  ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 16),
        const GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              CardHead(title: 'كيف تُحسب أرقامك'),
              SizedBox(height: 12),
              _Explain(
                  'رصيد المحفظة = ما دخلها (دخل، وسداد ديون لك، وصرف من عملة أخرى، وسحب من المدخرات، وتسوية بالزيادة) ناقص ما خرج منها (مصاريف، وسداد ديون عليك، وصرف إلى عملة أخرى، وإيداع في المدخرات، وتسوية بالنقص).'),
              _Explain('المدخرات مال منفصل عن المحفظة. لا تُنفق منها إلا إن سحبتها إلى المحفظة، أو اخترتها مصدراً للمصروف أو السداد.'),
              _Explain(
                  'الصرف يحوّل المال من عملة إلى أخرى داخل المحفظة، ولا يُحسب دخلاً ولا مصروفاً. ما تستلمه بالدولار يصبح رصيد محفظة الدولار، فتُسدّد منه الديون بالدولار.'),
              _Explain(
                  'تسوية الرصيد: إن كان عندك مال لم تسجّله، مثل مبلغ في البيت، فاضغط «تعديل الرصيد» وأدخل ما تملكه فعلاً، وسيُسجَّل الفرق تسوية.'),
            ],
          ),
        ),
      ],
    );
  }
}

class _Explain extends StatelessWidget {
  const _Explain(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Text(text, style: const TextStyle(fontSize: 13, height: 1.7, color: AppColors.ink2)),
    );
  }
}

class _Stat extends StatelessWidget {
  const _Stat({required this.label, required this.value, this.color = AppColors.ink});

  final String label;
  final double value;
  final Color color;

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
            child: MoneyText(value: value, currency: baseCurrency,
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w700, color: color)),
          ),
        ],
      ),
    );
  }
}

class _WalletCard extends StatelessWidget {
  const _WalletCard({required this.wallet, required this.estimate, required this.onAdjust});

  final WalletView wallet;
  final double? estimate;
  final VoidCallback onAdjust;

  @override
  Widget build(BuildContext context) {
    final net = wallet.cash + wallet.savings + wallet.owedToMe - wallet.iOwe;
    final rows = <({String label, double value, Color color})>[
      (label: 'في المدخرات', value: wallet.savings, color: AppColors.savings),
      (label: 'ديون لك لم تُسدَّد', value: wallet.owedToMe, color: AppColors.lent),
      (label: 'ديون عليك لم تُسدَّد', value: wallet.iOwe, color: AppColors.borrowed),
    ].where((row) => row.value != 0).toList();

    return GlassCard(
      padding: const EdgeInsets.all(18),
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
                    Text(wallet.currency, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 17)),
                    if (estimate != null)
                      Text.rich(TextSpan(
                        style: const TextStyle(fontSize: 12, color: AppColors.subtle),
                        children: [
                          const TextSpan(text: '≈ '),
                          WidgetSpan(
                            alignment: PlaceholderAlignment.middle,
                            child: MoneyText(value: estimate!, currency: baseCurrency,
                                style: const TextStyle(fontSize: 12, color: AppColors.subtle)),
                          ),
                          const TextSpan(text: ' تقديراً'),
                        ],
                      )),
                  ],
                ),
              ),
              PillButton(label: 'تعديل الرصيد', icon: Icons.edit, small: true,
                  variant: PillVariant.ghost, onPressed: onAdjust),
            ],
          ),
          const SizedBox(height: 14),
          const Text('في المحفظة الآن', style: TextStyle(fontSize: 12, color: AppColors.subtle)),
          const SizedBox(height: 4),
          FittedBox(
            fit: BoxFit.scaleDown,
            alignment: AlignmentDirectional.centerStart,
            child: MoneyText(
              value: wallet.cash,
              currency: wallet.currency,
              style: TextStyle(
                fontSize: 26,
                fontWeight: FontWeight.w800,
                color: wallet.cash < 0 ? AppColors.over : AppColors.ink,
              ),
            ),
          ),
          if (rows.isNotEmpty) ...[
            const SizedBox(height: 12),
            for (final row in rows)
              Padding(
                padding: const EdgeInsets.only(bottom: 6),
                child: Row(
                  children: [
                    Expanded(child: Text(row.label, style: const TextStyle(fontSize: 13, color: AppColors.ink2))),
                    MoneyText(value: row.value, currency: wallet.currency,
                        style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: row.color)),
                  ],
                ),
              ),
          ],
          const Divider(height: 22, color: Colors.white12),
          Row(
            children: [
              Expanded(
                child: Text('صافي ${wallet.currency}',
                    style: const TextStyle(fontWeight: FontWeight.w700)),
              ),
              MoneyText(
                value: net,
                currency: wallet.currency,
                style: TextStyle(fontWeight: FontWeight.w800, color: net < 0 ? AppColors.over : AppColors.brand200),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _KindTable extends StatelessWidget {
  const _KindTable({required this.currency, required this.rows, required this.walletCash, required this.walletSavings});

  final String currency;
  final List<({MovementKind kind, _KindSum sum})> rows;
  final double walletCash;
  final double walletSavings;

  @override
  Widget build(BuildContext context) {
    const head = TextStyle(fontSize: 12, color: AppColors.subtle);
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.only(bottom: 6),
          child: Row(
            children: const [
              Expanded(flex: 5, child: Text('الحركة', style: head)),
              Expanded(flex: 3, child: Text('على المحفظة', textAlign: TextAlign.end, style: head)),
              Expanded(flex: 3, child: Text('على المدخرات', textAlign: TextAlign.end, style: head)),
            ],
          ),
        ),
        for (final row in rows)
          Container(
            padding: const EdgeInsets.symmetric(vertical: 8),
            decoration: const BoxDecoration(border: Border(top: BorderSide(color: Colors.white10))),
            child: Row(
              children: [
                Expanded(
                  flex: 5,
                  child: Text.rich(TextSpan(
                    style: const TextStyle(fontSize: 13, color: AppColors.ink2),
                    children: [
                      TextSpan(text: _kindLabel[row.kind]),
                      TextSpan(
                          text: ' (${row.sum.count})',
                          style: const TextStyle(fontSize: 11, color: AppColors.subtle)),
                    ],
                  )),
                ),
                Expanded(flex: 3, child: _SignedValue(value: row.sum.cash, currency: currency)),
                Expanded(flex: 3, child: _SignedValue(value: row.sum.savings, currency: currency)),
              ],
            ),
          ),
        Container(
          padding: const EdgeInsets.symmetric(vertical: 8),
          decoration: const BoxDecoration(border: Border(top: BorderSide(color: Colors.white24))),
          child: Row(
            children: [
              const Expanded(
                flex: 5,
                child: Text('الرصيد الحالي', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700)),
              ),
              Expanded(
                flex: 3,
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: AlignmentDirectional.centerEnd,
                  child: MoneyText(value: walletCash, currency: currency,
                      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppColors.brand200)),
                ),
              ),
              Expanded(
                flex: 3,
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  alignment: AlignmentDirectional.centerEnd,
                  child: MoneyText(value: walletSavings, currency: currency,
                      style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppColors.savings)),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _SignedValue extends StatelessWidget {
  const _SignedValue({required this.value, required this.currency});

  final double value;
  final String currency;

  @override
  Widget build(BuildContext context) {
    if (value == 0) {
      return const Text('0', textAlign: TextAlign.end, style: TextStyle(fontSize: 13, color: AppColors.subtle));
    }
    final positive = value > 0;
    return Text(
      '${positive ? '+' : '−'}${formatMoney(value.abs())} $currency',
      textAlign: TextAlign.end,
      textDirection: TextDirection.ltr,
      style: TextStyle(
        fontSize: 13,
        fontWeight: FontWeight.w600,
        color: positive ? AppColors.income : AppColors.expense,
      ),
    );
  }
}

class _MovementTile extends StatelessWidget {
  const _MovementTile({required this.movement, required this.today, required this.onTap});

  final WalletMovement movement;
  final DateTime today;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final m = movement;
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 10),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(_movementTitle(m), maxLines: 1, overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                  const SizedBox(height: 2),
                  Text(dayLabel(m.entry.date, today),
                      style: const TextStyle(fontSize: 12, color: AppColors.subtle)),
                ],
              ),
            ),
            const SizedBox(width: 10),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                if (m.cash != 0)
                  Text(
                    '${m.cash > 0 ? '+' : '−'}${formatMoney(m.cash.abs())}',
                    textDirection: TextDirection.ltr,
                    style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: m.cash > 0 ? AppColors.income : AppColors.expense,
                    ),
                  )
                else
                  const Text('بلا أثر على المحفظة', style: TextStyle(fontSize: 12, color: AppColors.subtle)),
                if (m.savings != 0)
                  Text(
                    'مدخرات ${m.savings > 0 ? '+' : '−'}${formatMoney(m.savings.abs())}',
                    textDirection: TextDirection.ltr,
                    style: const TextStyle(fontSize: 12, color: AppColors.savings),
                  ),
                Text(
                  'الرصيد ${formatMoney(m.cashAfter)}',
                  textDirection: TextDirection.ltr,
                  style: const TextStyle(fontSize: 11, color: AppColors.muted),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _ExchangeTile extends StatelessWidget {
  const _ExchangeTile({required this.tx, required this.price, required this.today, required this.onTap});

  final Transaction tx;
  final double? price;
  final DateTime today;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    const numStyle = TextStyle(fontWeight: FontWeight.w700);
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 10),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text.rich(TextSpan(
              style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
              children: [
                const TextSpan(text: 'دفعت '),
                TextSpan(text: formatMoney(tx.amount), style: numStyle),
                TextSpan(text: ' ${tx.currency} واستلمت '),
                TextSpan(text: formatMoney(tx.toAmount ?? 0), style: numStyle),
                TextSpan(text: ' ${tx.toCurrency ?? ''}'),
              ],
            )),
            const SizedBox(height: 2),
            Text(
              '${dayLabel(tx.date, today)}${price != null ? ' · سعر الدولار ${formatMoney(price!)} ل.س' : ''}',
              style: const TextStyle(fontSize: 12, color: AppColors.subtle),
            ),
          ],
        ),
      ),
    );
  }
}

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
