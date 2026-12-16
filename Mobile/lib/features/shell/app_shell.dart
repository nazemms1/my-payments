// الهيكل العام للجوال: شريط علوي فيه اسم التطبيق وزر الإعدادات، وشريط سفلي بالصفحات الأربع، والمحتوى يتمرر وحده.
// ترجمة لـ AppShell.tsx و MobileHeader.tsx و BottomNav و navItems.ts.
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../state/finance_store.dart';
import '../../ui/theme.dart';
import '../../ui/widgets.dart';
import '../debts/debts_page.dart';
import '../home/home_page.dart';
import '../settings/settings_page.dart';
import '../stats/stats_page.dart';
import '../transactions/transactions_page.dart';

class _NavItem {
  const _NavItem(this.label, this.icon);
  final String label;
  final IconData icon;
}

const List<_NavItem> _navItems = [
  _NavItem('الرئيسية', Icons.home_rounded),
  _NavItem('العمليات', Icons.list_alt_rounded),
  _NavItem('الإحصاءات', Icons.bar_chart_rounded),
  _NavItem('الديون', Icons.handshake_outlined),
];

class AppShell extends StatefulWidget {
  const AppShell({super.key});

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  int _index = 0;
  final ScrollController _scroll = ScrollController();

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  void _select(int index) {
    if (index == _index) return;
    setState(() => _index = index);
    // كل صفحة تبدأ من أعلاها، لأن التمرير يحدث داخل المنطقة وحدها
    if (_scroll.hasClients) _scroll.jumpTo(0);
  }

  Widget _page() {
    switch (_index) {
      case 1:
        return const TransactionsPage();
      case 2:
        return const StatsPage();
      case 3:
        return const DebtsPage();
      default:
        return const HomePage();
    }
  }

  @override
  Widget build(BuildContext context) {
    final store = context.watch<FinanceStore>();

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            _Header(),
            Expanded(
              child: SingleChildScrollView(
                controller: _scroll,
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
                child: _Content(store: store, page: _page()),
              ),
            ),
            _BottomNav(index: _index, onSelect: _select),
          ],
        ),
      ),
    );
  }
}

class _Header extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 8, 12, 8),
      decoration: BoxDecoration(
        color: AppColors.brand950.withValues(alpha: 0.95),
        border: const Border(bottom: BorderSide(color: Colors.white10)),
      ),
      child: Row(
        children: [
          Container(
            width: 32,
            height: 32,
            decoration: BoxDecoration(
              color: AppColors.brand300,
              borderRadius: BorderRadius.circular(10),
            ),
            child: const Icon(Icons.account_balance_wallet_rounded, size: 17, color: AppColors.brand950),
          ),
          const SizedBox(width: 10),
          const Expanded(
            child: Text('مصاريفي', style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800)),
          ),
          IconPill(
            icon: Icons.settings_outlined,
            tooltip: 'الإعدادات',
            onPressed: () => openSettingsScreen(context),
          ),
        ],
      ),
    );
  }
}

/// المحتوى: خطأ التحميل إن وُجد، ثم هيكل التحميل أو الصفحة
class _Content extends StatelessWidget {
  const _Content({required this.store, required this.page});

  final FinanceStore store;
  final Widget page;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (store.error != null) ...[
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
            decoration: BoxDecoration(
              color: const Color(0xFF4C0519).withValues(alpha: 0.5),
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.over.withValues(alpha: 0.4)),
            ),
            child: Text(store.error!, style: const TextStyle(fontSize: 13, color: AppColors.rose200)),
          ),
          const SizedBox(height: 14),
        ],
        if (store.loading)
          const _LoadingBlock()
        else
          page,
      ],
    );
  }
}

class _LoadingBlock extends StatelessWidget {
  const _LoadingBlock();

  @override
  Widget build(BuildContext context) {
    return const Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SizedBox(height: 8),
        Center(child: CircularProgressIndicator(color: AppColors.brand300)),
        SizedBox(height: 16),
        Text('جارٍ تحميل البيانات…', textAlign: TextAlign.center,
            style: TextStyle(fontSize: 13, color: AppColors.subtle)),
      ],
    );
  }
}

class _BottomNav extends StatelessWidget {
  const _BottomNav({required this.index, required this.onSelect});

  final int index;
  final ValueChanged<int> onSelect;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(8, 6, 8, 8),
      decoration: BoxDecoration(
        color: AppColors.brand950.withValues(alpha: 0.96),
        border: const Border(top: BorderSide(color: Colors.white10)),
      ),
      child: SafeArea(
        top: false,
        child: Row(
          children: [
            for (var i = 0; i < _navItems.length; i++)
              Expanded(
                child: _NavButton(
                  item: _navItems[i],
                  selected: i == index,
                  onTap: () => onSelect(i),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class _NavButton extends StatelessWidget {
  const _NavButton({required this.item, required this.selected, required this.onTap});

  final _NavItem item;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = selected ? AppColors.brand200 : AppColors.subtle;
    return Semantics(
      selected: selected,
      button: true,
      label: item.label,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.symmetric(vertical: 6),
          decoration: BoxDecoration(
            color: selected ? AppColors.brand300.withValues(alpha: 0.12) : Colors.transparent,
            borderRadius: BorderRadius.circular(16),
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(item.icon, size: 22, color: color),
              const SizedBox(height: 3),
              Text(
                item.label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                  color: color,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
