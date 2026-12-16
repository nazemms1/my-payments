// الإعدادات: الحساب والراتب وسعر الصرف التقديري والاحتياطي، وتوزيع الراتب على بنود الخطة.
// ترجمة لـ SettingsPage.tsx. تُفتح شاشةً كاملة من رأس الصفحة الرئيسية.
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../domain/finance.dart';
import '../../domain/models.dart';
import '../../state/finance_store.dart';
import '../../ui/theme.dart';
import '../../ui/widgets.dart';
import '../common/format.dart';

/// شاشة الإعدادات كاملة، تُفتح من الرأس
Future<void> openSettingsScreen(BuildContext context) {
  final store = context.read<FinanceStore>();
  return Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) => ChangeNotifierProvider.value(
        value: store,
        child: const SettingsScreen(),
      ),
    ),
  );
}

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      appBar: AppBar(
        backgroundColor: Colors.transparent,
        elevation: 0,
        title: const Text('الإعدادات', style: TextStyle(fontWeight: FontWeight.w800)),
      ),
      body: const SafeArea(
        child: SingleChildScrollView(
          padding: EdgeInsets.fromLTRB(16, 8, 16, 32),
          child: SettingsPage(),
        ),
      ),
    );
  }
}

class SettingsPage extends StatefulWidget {
  const SettingsPage({super.key});

  @override
  State<SettingsPage> createState() => _SettingsPageState();
}

class _SettingsPageState extends State<SettingsPage> {
  late final TextEditingController _salary;
  late final TextEditingController _fxRate;
  late final TextEditingController _reserve;
  late String _fxDate;
  final Map<String, TextEditingController> _pct = {};
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    final current = context.read<FinanceStore>().view.settings;
    _salary = TextEditingController(text: current.salaryUsd > 0 ? _plain(current.salaryUsd) : '');
    _fxRate = TextEditingController(text: _plain(current.fxRate));
    _reserve = TextEditingController(text: current.reserve > 0 ? _plain(current.reserve) : '');
    _fxDate = current.fxDate;
    _resetPct(current.pct);
  }

  @override
  void dispose() {
    _salary.dispose();
    _fxRate.dispose();
    _reserve.dispose();
    for (final c in _pct.values) {
      c.dispose();
    }
    super.dispose();
  }

  static String _plain(double v) => v == v.roundToDouble() ? v.toInt().toString() : v.toString();

  /// نسب البنود كنصوص للحقول، مع الافتراضي لأي بند غير محفوظ
  void _resetPct(Map<String, double>? map) {
    for (final group in planGroups) {
      for (final item in group.items) {
        final double value = map?[item.key] ?? defaultPct[item.key] ?? 0.0;
        final existing = _pct[item.key];
        if (existing != null) {
          existing.text = _plain(value);
        } else {
          _pct[item.key] = TextEditingController(text: _plain(value));
        }
      }
    }
  }

  double _num(TextEditingController c) => double.tryParse(c.text.trim()) ?? 0;

  Future<void> _pickFxDate() async {
    final initial = DateTime.tryParse(_fxDate) ?? DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
      locale: const Locale('ar'),
    );
    if (picked != null) setState(() => _fxDate = toInputDate(picked));
  }

  Future<void> _save() async {
    final store = context.read<FinanceStore>();
    final rate = _num(_fxRate);
    if (!(rate > 0)) {
      showToast(context, 'أدخل سعر الصرف التقديري', error: true);
      return;
    }
    if (_totalPct > 100 + 1e-9) {
      showToast(context, 'مجموع النسب أكبر من 100%', error: true);
      return;
    }

    final map = <String, double>{};
    for (final group in planGroups) {
      for (final item in group.items) {
        map[item.key] = _num(_pct[item.key]!).clamp(0, double.infinity).toDouble();
      }
    }

    setState(() => _busy = true);
    try {
      await store.repo.savePlanSettings(
        store.uid,
        PlanSettings(
          salaryUsd: _num(_salary).clamp(0, double.infinity).toDouble(),
          fxRate: rate,
          fxDate: _fxDate,
          reserve: _num(_reserve).clamp(0, double.infinity).toDouble(),
          pct: map,
        ),
      );
      if (!mounted) return;
      showToast(context, 'تم حفظ الإعدادات ✓');
      setState(() => _busy = false);
    } catch (_) {
      if (!mounted) return;
      showToast(context, 'تعذّر الحفظ. تحقق من الاتصال وحاول مجدداً.', error: true);
      setState(() => _busy = false);
    }
  }

  double get _totalPct => _pct.values.fold<double>(0, (sum, c) => sum + (double.tryParse(c.text.trim()) ?? 0));

  Future<void> _signOut() async {
    // نعيد الجذر قبل الخروج، فلا تبقى شاشات مفتوحة فوق شاشة الدخول
    Navigator.of(context).popUntil((route) => route.isFirst);
    await FirebaseAuth.instance.signOut();
  }

  @override
  Widget build(BuildContext context) {
    final view = context.watch<FinanceStore>().view;
    final total = _totalPct;
    final overflow = total > 100 + 1e-9;
    final underflow = !overflow && (total - 100).abs() > 1e-9;
    final salaryEstimate = _num(_salary) * _num(_fxRate);
    final email = FirebaseAuth.instance.currentUser?.email ?? '';

    final statusColor = overflow
        ? AppColors.over
        : (underflow ? AppColors.savings : AppColors.brand400);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GlassCard(
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('مسجّل الدخول بالبريد', style: TextStyle(fontSize: 12, color: AppColors.subtle)),
                    const SizedBox(height: 4),
                    Text(email,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        textDirection: TextDirection.ltr,
                        style: const TextStyle(fontWeight: FontWeight.w600)),
                  ],
                ),
              ),
              PillButton(label: 'تسجيل الخروج', icon: Icons.logout, variant: PillVariant.ghost, small: true, onPressed: _signOut),
            ],
          ),
        ),
        const SizedBox(height: 16),
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const CardHead(
                title: 'الراتب وسعر الصرف',
                hint: 'سعر الصرف هنا تقديري فقط. كل راتب تسجّله يحفظ سعر قبضه الفعلي',
              ),
              const SizedBox(height: 14),
              Row(
                children: [
                  Expanded(
                    child: LabeledField(
                      label: 'الراتب بالدولار',
                      child: _Input(controller: _salary, onChanged: () => setState(() {})),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: LabeledField(
                      label: 'سعر الصرف التقديري (ل.س لكل دولار)',
                      child: _Input(controller: _fxRate, onChanged: () => setState(() {})),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: LabeledField(
                      label: 'تاريخ السعر التقديري',
                      child: InkWell(
                        onTap: _pickFxDate,
                        borderRadius: BorderRadius.circular(14),
                        child: InputDecorator(
                          decoration: fieldDecoration(),
                          child: Text(_fxDate, textDirection: TextDirection.ltr),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: LabeledField(
                      label: 'الحد الأدنى للاحتياطي (ل.س)',
                      hint: const Text('ينبّهك إذا نزل الرصيد دونه',
                          style: TextStyle(fontSize: 11, color: AppColors.subtle)),
                      child: _Input(controller: _reserve, onChanged: () => setState(() {})),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: Colors.black.withValues(alpha: 0.2),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(children: [
                      const Text('الراتب التقديري: ', style: TextStyle(fontSize: 13, color: AppColors.ink2)),
                      MoneyText(value: salaryEstimate, currency: baseCurrency,
                          style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: AppColors.brand200)),
                    ]),
                    const SizedBox(height: 2),
                    const Text('يُستخدم للمتوقع قبل تسجيل الراتب الفعلي فقط.',
                        style: TextStyle(fontSize: 11, color: AppColors.subtle)),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),
        GlassCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: CardHead(
                      title: 'توزيع الراتب حسب الاحتياجات',
                      hint: 'كل بند نسبة من الراتب، ومجموع النسب يجب أن يساوي 100%',
                    ),
                  ),
                  PillButton(
                    label: 'الافتراضي',
                    icon: Icons.restore,
                    small: true,
                    variant: PillVariant.ghost,
                    onPressed: () => setState(() => _resetPct(null)),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 10,
                runSpacing: 8,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                    decoration: BoxDecoration(
                      color: statusColor.withValues(alpha: 0.15),
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: statusColor.withValues(alpha: 0.3)),
                    ),
                    child: Text(
                      'المجموع ${_plain((total * 100).roundToDouble() / 100)}%',
                      textDirection: TextDirection.ltr,
                      style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: statusColor),
                    ),
                  ),
                  Text(
                    overflow
                        ? 'مجموع النسب أكبر من 100%، لن يُحفظ حتى تعدّله.'
                        : (underflow
                            ? 'المجموع أقل من 100%، سيبقى جزء من الراتب غير مخصص.'
                            : 'التوزيع مكتمل.'),
                    style: TextStyle(fontSize: 12, color: statusColor),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              for (final group in planGroups) ...[
                Container(
                  width: double.infinity,
                  padding: const EdgeInsets.all(14),
                  margin: const EdgeInsets.only(bottom: 12),
                  decoration: BoxDecoration(
                    color: Colors.black.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(group.label, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w800)),
                      const SizedBox(height: 10),
                      for (final item in group.items)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 10),
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(item.key,
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(fontSize: 13, color: AppColors.ink2)),
                                    Text(
                                      '${formatMoney(((salaryEstimate * _num(_pct[item.key]!)) / 100).roundToDouble())} ل.س',
                                      textDirection: TextDirection.ltr,
                                      style: const TextStyle(fontSize: 11, color: AppColors.subtle),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(width: 10),
                              SizedBox(
                                width: 104,
                                child: TextField(
                                  controller: _pct[item.key],
                                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                                  textAlign: TextAlign.center,
                                  decoration: fieldDecoration(suffix: const Padding(
                                    padding: EdgeInsets.only(right: 8),
                                    child: Text('%', style: TextStyle(color: AppColors.muted)),
                                  )),
                                  onChanged: (_) => setState(() {}),
                                ),
                              ),
                            ],
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 16),
        PillButton(
          label: _busy ? 'جارٍ الحفظ…' : 'حفظ الإعدادات',
          icon: Icons.save_outlined,
          block: true,
          onPressed: (_busy || overflow) ? null : _save,
        ),
        // أرقام الخطة الحالية للمرجعية فقط
        const SizedBox(height: 8),
        Text(
          'سعر الصرف المحفوظ: ${formatMoney(view.settings.fxRate)} ل.س بتاريخ ${view.settings.fxDate}',
          textAlign: TextAlign.center,
          style: const TextStyle(fontSize: 11, color: AppColors.subtle),
        ),
      ],
    );
  }
}

class _Input extends StatelessWidget {
  const _Input({required this.controller, required this.onChanged});

  final TextEditingController controller;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) {
    return TextField(
      controller: controller,
      keyboardType: const TextInputType.numberWithOptions(decimal: true),
      style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w600),
      decoration: fieldDecoration(),
      onChanged: (_) => onChanged(),
    );
  }
}
