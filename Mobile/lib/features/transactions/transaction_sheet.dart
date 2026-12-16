// نافذة العملية: مصروف أو دخل أو صرف عملة أو مدخرات (في الاتجاهين) مع الدفع من المدخرات.
// تُدخل بالصوت أو بالنص أو يدوياً، وتُعدّل عملية موجودة أو تنسخها كعملية جديدة. ترجمة لـ TransactionSheet.tsx
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../domain/finance.dart';
import '../../domain/items.dart';
import '../../domain/models.dart';
import '../../domain/parser.dart';
import '../../domain/transaction_form.dart';
import '../../domain/view.dart';
import '../../state/finance_store.dart';
import '../../ui/app_sheet.dart';
import '../../ui/theme.dart';
import '../../ui/widgets.dart';
import '../common/format.dart';
import '../voice/speech_service.dart';

/// يفتح نافذة العملية: جديدة، أو تعديل عملية موجودة، أو عملية جديدة مبدأها مخصص
Future<void> openTransactionSheet(
  BuildContext context, {
  required FinanceStore store,
  Transaction? editing,
  TxType? initialType,
  String? initialItem,
}) {
  return showAppSheet<void>(
    context,
    store: store,
    title: editing != null ? 'تعديل عملية' : 'عملية جديدة',
    builder: (_) => TransactionSheet(editing: editing, initialType: initialType, initialItem: initialItem),
  );
}

const List<({TxType value, String label})> _typeOptions = [
  (value: TxType.expense, label: 'مصروف'),
  (value: TxType.income, label: 'دخل'),
  (value: TxType.exchange, label: 'صرف عملة'),
  (value: TxType.savings, label: 'مدخرات'),
];

const List<({SavingsDirection value, String label})> _directionOptions = [
  (value: SavingsDirection.deposit, label: 'إلى المدخرات'),
  (value: SavingsDirection.withdraw, label: 'إلى المحفظة'),
];

const List<({SavingsDirection value, String label})> _adjustmentOptions = [
  (value: SavingsDirection.deposit, label: 'زيادة في الرصيد'),
  (value: SavingsDirection.withdraw, label: 'نقص من الرصيد'),
];

const List<({Pocket value, String label})> _pocketOptions = [
  (value: Pocket.cash, label: 'من المحفظة'),
  (value: Pocket.savings, label: 'من المدخرات'),
];

const String _example = 'صرفت خمسة وعشرين ليرة على الغداء';

/// شرح كل نوع بلغة بسيطة، لأن الفرق بين المدخرات والصرف ليس واضحاً من الحقول وحدها
const Map<String, String> _modeNotes = {
  'exchange':
      'صرف عملة: يخرج المبلغ من محفظة العملة التي تدفعها، ويدخل المستلم إلى محفظة العملة الأخرى. لا يُحسب دخلاً ولا مصروفاً، ولا يمسّ المدخرات.',
  'deposit':
      'إيداع في المدخرات: يخرج المبلغ من محفظتك ويُحفظ في المدخرات بعملته. المدخرات ليست في يدك للإنفاق، وتعود إلى المحفظة بالسحب، أو تُنفق منها إن اخترتها كمصدر.',
  'withdraw': 'سحب من المدخرات: يعود المبلغ من المدخرات إلى محفظتك. المستلم بالليرة يُضاف إلى محفظة الليرة.',
  'adjustment': 'تسوية الرصيد: تُسجَّل الفرق بين ما تملكه فعلاً وما تُظهره المحفظة، فيطابقها. لا تُحسب دخلاً ولا مصروفاً.',
};

class TransactionSheet extends StatefulWidget {
  const TransactionSheet({super.key, this.editing, this.initialType, this.initialItem});

  final Transaction? editing;
  final TxType? initialType;
  final String? initialItem;

  @override
  State<TransactionSheet> createState() => _TransactionSheetState();
}

class _TransactionSheetState extends State<TransactionSheet> {
  late Transaction? _target = widget.editing;
  late TransactionFormValues _values;
  final Map<TransactionField, String> _errors = {};
  final _amount = TextEditingController();
  final _currency = TextEditingController();
  final _rate = TextEditingController();
  final _toAmount = TextEditingController();
  final _toCurrency = TextEditingController();
  final _item = TextEditingController();
  final _note = TextEditingController();
  final _transcript = TextEditingController();
  final _speech = SpeechService();

  String _interim = '';
  String? _voiceStatus;
  bool _listening = false;
  bool _busy = false;
  bool _confirmDelete = false;
  bool _voiceReady = false;

  bool get _isNew => _target == null;

  @override
  void initState() {
    super.initState();
    final store = context.read<FinanceStore>();
    final fxRate = store.view.settings.fxRate;
    if (widget.editing != null) {
      _values = valuesFromTransaction(widget.editing!, fxRate);
    } else {
      final fresh = emptyTransactionValues(widget.initialType ?? TxType.expense, fxRate, defaultDateFor(store.month));
      final items = _items(store);
      final known = widget.initialItem != null ? findItem(widget.initialItem!, items) : null;
      if (known == null) {
        fresh.item = widget.initialItem ?? '';
      } else {
        fresh.type = TxType.expense;
        fresh.item = known.name;
        if (categoriesFor(TxType.expense).contains(known.lastCategory)) fresh.category = known.lastCategory;
      }
      _values = fresh;
    }
    _syncControllers();
    _initVoice();
  }

  Future<void> _initVoice() async {
    if (!_isNew) return;
    final ok = await _speech.init(onError: (message) {
      if (!mounted) return;
      setState(() {
        _listening = false;
        _voiceStatus = message.isEmpty ? 'تعذّر التعرف على الصوت' : 'تعذّر التعرف على الصوت: $message';
      });
    });
    if (!mounted) return;
    setState(() => _voiceReady = ok);
  }

  @override
  void dispose() {
    _speech.cancel();
    for (final c in [_amount, _currency, _rate, _toAmount, _toCurrency, _item, _note, _transcript]) {
      c.dispose();
    }
    super.dispose();
  }

  List<ItemSummary> _items(FinanceStore store) =>
      summarizeItems(store.transactions, store.month, store.view.settings.fxRate).values.toList();

  void _syncControllers() {
    _amount.text = _values.amount;
    _currency.text = _values.currency;
    _rate.text = _values.rate;
    _toAmount.text = _values.toAmount;
    _toCurrency.text = _values.toCurrency;
    _item.text = _values.item;
    _note.text = _values.note;
  }

  void _clearError(TransactionField field) {
    _errors.remove(field);
  }

  void _applyText(String text) {
    final store = context.read<FinanceStore>();
    final parsed = parseTransaction(text);
    if (parsed.amount == null) {
      showToast(context, 'لم أجد مبلغاً في النص، جرّب مثلاً: صرفت عشرة آلاف على البنزين', error: true);
      return;
    }
    setState(() {
      _errors.clear();
      _values = valuesFromParsed(parsed, store.view.settings.fxRate, _values.date);
      _syncControllers();
    });
  }

  Future<void> _toggleVoice() async {
    if (_listening) {
      await _speech.stop();
      setState(() => _listening = false);
      return;
    }
    setState(() {
      _listening = true;
      _voiceStatus = null;
      _interim = '';
    });
    await _speech.start(
      onText: (text) {
        if (!mounted) return;
        setState(() {
          _interim = text;
          _transcript.text = text;
        });
      },
      onFinal: (text) {
        if (!mounted) return;
        setState(() {
          _listening = false;
          _transcript.text = text;
        });
        _applyText(text);
      },
    );
  }

  void _changeType(TxType type) {
    setState(() {
      _values.type = type;
      _values.category = categoryForType(type, _values.category);
    });
  }

  void _swapAmounts() {
    setState(() {
      final amount = _values.amount;
      final currency = _values.currency;
      _values.amount = _values.toAmount;
      _values.currency = _values.toCurrency;
      _values.toAmount = amount;
      _values.toCurrency = currency;
      _errors.clear();
      _syncControllers();
    });
  }

  /// المخصص: إن طابق موجوداً يقترح تصنيف آخر عملية فيه
  void _typeItem(String raw) {
    final store = context.read<FinanceStore>();
    final match = findItem(raw, _items(store));
    setState(() {
      _values.item = raw;
      if (match != null && categoriesFor(TxType.expense).contains(match.lastCategory)) {
        _values.category = match.lastCategory;
      }
      _clearError(TransactionField.item);
    });
  }

  /// اختيار مخصص سابق من الشرائح: يملأ الحقل ثم يطبّق الاقتراحات نفسها
  void _pickItemChip(String name) {
    _item.text = name;
    _typeItem(name);
  }

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _values.date,
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
      locale: const Locale('ar'),
    );
    if (picked == null) return;
    setState(() {
      _values.date = DateTime(picked.year, picked.month, picked.day, 12);
      _clearError(TransactionField.date);
    });
  }

  void _showError(String? message) {
    if (message != null) showToast(context, message, error: true);
  }

  Future<void> _save() async {
    final store = context.read<FinanceStore>();
    final items = _items(store);
    final date = _values.date;
    // المخصص يُحفظ باسمه الموجود إن طابقه، حتى لا يتكرر بكتابة مختلفة
    final next = _values.copy()..item = resolveItemName(_values.item, items) ?? '';
    final problems = validateTransaction(next, date);
    if (problems.isNotEmpty) {
      setState(() {
        _errors
          ..clear()
          ..addEntries(problems.map((p) => MapEntry(p.field, p.message)));
      });
      showToast(context, 'أكمل الحقول المعلّمة بالأحمر', error: true);
      return;
    }

    final built = buildTransaction(next, date);
    if (!built.ok) {
      showToast(context, built.error!, error: true);
      return;
    }

    setState(() => _busy = true);
    try {
      final input = built.value!;
      if (_target != null) {
        await store.repo.updateTransaction(store.uid, _target!.id, input);
      } else {
        await store.repo.createTransaction(store.uid, input);
      }
      store.setMonth(monthKeyOf(input.date));
      if (!mounted) return;
      showToast(context, _target != null ? 'تم حفظ التعديل ✓' : 'تم الحفظ ✓');
      Navigator.of(context).pop();
    } catch (_) {
      if (!mounted) return;
      showToast(context, 'تعذّر الحفظ. تحقق من الاتصال وحاول مجدداً.', error: true);
      setState(() => _busy = false);
    }
  }

  Future<void> _remove() async {
    final store = context.read<FinanceStore>();
    final target = _target;
    if (target == null) return;
    setState(() => _busy = true);
    try {
      await store.repo.deleteTransaction(store.uid, target.id);
      if (!mounted) return;
      showToast(context, 'تم حذف العملية');
      Navigator.of(context).pop();
    } catch (_) {
      if (!mounted) return;
      showToast(context, 'تعذّر الحذف. حاول مجدداً.', error: true);
      setState(() {
        _busy = false;
        _confirmDelete = false;
      });
    }
  }

  /// نسخ العملية الحالية كعملية جديدة بتاريخ اليوم، دون أن تُعدَّل الأصلية
  void _copyAsNew() {
    setState(() {
      _target = null;
      _confirmDelete = false;
      _errors.clear();
      final now = DateTime.now();
      _values.date = DateTime(now.year, now.month, now.day, 12);
    });
    // النسخة عملية جديدة، فيحتاج قسم الصوت إلى تهيئة التعرف كما في الإدخال الجديد
    _initVoice();
  }

  @override
  Widget build(BuildContext context) {
    final store = context.watch<FinanceStore>();
    final view = store.view;
    final items = _items(store);
    final recentItems = [...items]..sort((a, b) => b.lastDate.compareTo(a.lastDate));
    final shownItems = recentItems.take(8).toList();

    final values = _values;
    final isUsd = values.currency.trim() == usd;
    final isSavings = values.type == TxType.savings;
    final isExpense = values.type == TxType.expense;
    final isExchange = values.type == TxType.exchange;
    final isAdjustment = values.type == TxType.adjustment;
    final isWithdraw = isSavings && values.direction == SavingsDirection.withdraw;
    final fromSavings = isExpense && values.pocket == Pocket.savings;
    final currency = values.currency.trim();
    final available = view.holdings[currency] ?? 0;
    final cashAvailable = walletBalance(
      store.transactions.where((t) => t.id != _target?.id),
      currency,
    );
    final amountValue = double.tryParse(values.amount.trim()) ?? 0;
    final overAvailable = (isWithdraw || fromSavings) && amountValue > available + 0.005;
    final overCash = isExchange && amountValue > cashAvailable + 0.005;
    final baseValue = isUsd && !isExchange && !isAdjustment ? baseHint(values.amount, values.currency, values.rate) : null;
    final toAmountValue = double.tryParse(values.toAmount.trim()) ?? 0;
    final impliedRate = isWithdraw && isUsd && amountValue > 0 && toAmountValue > 0 ? toAmountValue / amountValue : null;

    String? exchangeHint;
    if (isExchange && amountValue > 0 && toAmountValue > 0) {
      final price = exchangeRate(amountValue, currency, toAmountValue, values.toCurrency.trim());
      exchangeHint = price != null
          ? 'سعر الدولار الضمني ${formatMoney(price)} ل.س'
          : '1 $currency = ${(toAmountValue / amountValue).toStringAsFixed(4)} ${values.toCurrency.trim()}';
    }

    final mode = isExchange
        ? 'exchange'
        : isWithdraw
            ? 'withdraw'
            : isSavings
                ? 'deposit'
                : isAdjustment
                    ? 'adjustment'
                    : null;

    final currentItemKey = itemKey(values.item);
    final currentItem = findItem(values.item, items);

    return SheetScaffold(
      footer: _footer(),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (_isNew) _voiceSection(),
          const SizedBox(height: 16),
          const _SectionLabel('نوع العملية'),
          SegmentedBox<TxType>(
            value: values.type,
            options: _typeOptions,
            onChanged: _changeType,
          ),
          if (isSavings) ...[
            const SizedBox(height: 14),
            const _SectionLabel('اتجاه التحويل'),
            SegmentedBox<SavingsDirection>(
              value: values.direction,
              options: _directionOptions,
              onChanged: (d) => setState(() => values.direction = d),
            ),
          ],
          if (isAdjustment) ...[
            const SizedBox(height: 14),
            const _SectionLabel('اتجاه التسوية'),
            SegmentedBox<SavingsDirection>(
              value: values.direction,
              options: _adjustmentOptions,
              onChanged: (d) => setState(() => values.direction = d),
            ),
          ],
          if (mode != null) ...[
            const SizedBox(height: 12),
            _Note(text: _modeNotes[mode]!),
          ],
          const SizedBox(height: 16),
          LabeledField(
            label: isWithdraw ? 'المبلغ الذي تسحبه من المدخرات' : (isExchange ? 'المبلغ الذي تدفعه' : 'المبلغ'),
            error: _errors[TransactionField.amount],
            child: TextField(
              controller: _amount,
              keyboardType: const TextInputType.numberWithOptions(decimal: true),
              style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800),
              decoration: fieldDecoration(hint: '0', invalid: _errors.containsKey(TransactionField.amount)),
              onChanged: (v) => setState(() {
                values.amount = v;
                _clearError(TransactionField.amount);
              }),
            ),
          ),
          const SizedBox(height: 14),
          _CurrencyPicker(
            label: isWithdraw ? 'عملة المدخرات' : (isExchange ? 'العملة التي تدفعها' : 'العملة'),
            value: values.currency,
            error: _errors[TransactionField.currency],
            controller: _currency,
            onChanged: (next) => setState(() {
              values.currency = next;
              _clearError(TransactionField.currency);
            }),
          ),
          if (isExchange)
            _AvailableNote(currency: currency, available: cashAvailable, over: overCash, label: 'المتاح في المحفظة'),
          if (isExpense) ...[
            const SizedBox(height: 14),
            const _SectionLabel('مصدر المبلغ'),
            SegmentedBox<Pocket>(
              value: values.pocket,
              options: _pocketOptions,
              onChanged: (p) => setState(() => values.pocket = p),
            ),
            if (fromSavings) _AvailableNote(currency: currency, available: available, over: overAvailable),
          ],
          if (isWithdraw) _AvailableNote(currency: currency, available: available, over: overAvailable),
          if (isUsd && !isWithdraw && !isExchange && !isAdjustment) ...[
            const SizedBox(height: 14),
            LabeledField(
              label: 'سعر الصرف (ل.س لكل دولار)',
              error: _errors[TransactionField.rate],
              hint: Text(
                baseValue != null
                    ? 'يساوي ${formatMoney(baseValue)} ل.س. أدخل السعر الفعلي لهذه العملية.'
                    : 'أدخل السعر الذي تم به الصرف فعلاً',
                style: const TextStyle(fontSize: 12, color: AppColors.subtle),
              ),
              child: TextField(
                controller: _rate,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: fieldDecoration(invalid: _errors.containsKey(TransactionField.rate)),
                onChanged: (v) => setState(() {
                  values.rate = v;
                  _clearError(TransactionField.rate);
                }),
              ),
            ),
          ],
          if (isWithdraw) ...[
            const SizedBox(height: 14),
            LabeledField(
              label: 'المبلغ الذي تستلمه في المحفظة بالليرة السورية',
              error: _errors[TransactionField.toAmount],
              hint: Text(
                impliedRate != null
                    ? 'سعر البيع الضمني ${formatMoney(impliedRate)} ل.س لكل $currency'
                    : 'يُضاف هذا المبلغ إلى رصيد المحفظة',
                style: const TextStyle(fontSize: 12, color: AppColors.subtle),
              ),
              child: _numberField(_toAmount, TransactionField.toAmount, (v) => values.toAmount = v),
            ),
          ],
          if (isExchange) ...[
            const SizedBox(height: 14),
            _GroupBox(
              label: 'ما تستلمه في محفظته',
              trailing: IconPill(icon: Icons.swap_vert_rounded, tooltip: 'تبديل المبلغين', onPressed: _swapAmounts),
              children: [
                LabeledField(
                  label: 'المبلغ الذي تستلمه',
                  error: _errors[TransactionField.toAmount],
                  hint: Text(
                    exchangeHint ?? 'يُضاف إلى محفظة هذه العملة فوراً',
                    style: const TextStyle(fontSize: 12, color: AppColors.subtle),
                  ),
                  child: _numberField(_toAmount, TransactionField.toAmount, (v) => values.toAmount = v),
                ),
                const SizedBox(height: 12),
                _CurrencyPicker(
                  label: 'العملة التي تستلمها',
                  value: values.toCurrency,
                  error: _errors[TransactionField.toCurrency],
                  onChanged: (next) => setState(() {
                    values.toCurrency = next;
                    _clearError(TransactionField.toCurrency);
                  }),
                  controller: _toCurrency,
                ),
              ],
            ),
          ],
          if (isSavings && !isWithdraw) ...[
            const SizedBox(height: 14),
            _GroupBox(
              label: 'ما تشتريه بهذا المبلغ (اختياري)',
              hintText: 'مثل الذهب: تُحفظ كميته في المدخرات. للصرف بين الليرة والدولار استخدم «صرف عملة».',
              children: [
                LabeledField(
                  label: 'الكمية',
                  error: _errors[TransactionField.toAmount],
                  child: _numberField(_toAmount, TransactionField.toAmount, (v) => values.toAmount = v),
                ),
                const SizedBox(height: 12),
                _CurrencyPicker(
                  label: 'نوع الأصل',
                  value: values.toCurrency,
                  error: _errors[TransactionField.toCurrency],
                  onChanged: (next) => setState(() {
                    values.toCurrency = next;
                    _clearError(TransactionField.toCurrency);
                  }),
                  controller: _toCurrency,
                ),
              ],
            ),
          ],
          if (isExpense) ...[
            const SizedBox(height: 14),
            _GroupBox(
              label: 'المخصص',
              children: [
                LabeledField(
                  label: 'المخصص (اختياري)',
                  error: _errors[TransactionField.item],
                  hint: const Text(
                    'مثل: السيارة أو الكهرباء، لتجمع عليه عملياته',
                    style: TextStyle(fontSize: 12, color: AppColors.subtle),
                  ),
                  child: TextField(
                    controller: _item,
                    maxLength: itemMaxLength,
                    decoration: fieldDecoration(
                      hint: 'اكتب اسماً جديداً أو اختر سابقاً',
                      invalid: _errors.containsKey(TransactionField.item),
                    ),
                    onChanged: _typeItem,
                  ),
                ),
                if (shownItems.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  SizedBox(
                    height: 38,
                    child: ListView.separated(
                      scrollDirection: Axis.horizontal,
                      itemCount: shownItems.length,
                      separatorBuilder: (_, __) => const SizedBox(width: 8),
                      itemBuilder: (context, index) {
                        final item = shownItems[index];
                        return ChoiceChipBox(
                          label: item.name,
                          selected: currentItemKey.isNotEmpty && itemKey(item.name) == currentItemKey,
                          onTap: () => _pickItemChip(item.name),
                        );
                      },
                    ),
                  ),
                ],
                const SizedBox(height: 8),
                _ItemNote(name: cleanItemName(values.item), item: currentItem),
              ],
            ),
          ],
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: LabeledField(
                  label: 'التصنيف',
                  child: _CategoryDropdown(
                    value: values.category,
                    options: categoriesFor(values.type),
                    onChanged: (c) => setState(() => values.category = c),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: LabeledField(
                  label: 'التاريخ',
                  error: _errors[TransactionField.date],
                  child: InkWell(
                    onTap: _pickDate,
                    borderRadius: BorderRadius.circular(14),
                    child: InputDecorator(
                      decoration: fieldDecoration(invalid: _errors.containsKey(TransactionField.date)),
                      child: Text(toInputDate(values.date), textDirection: TextDirection.ltr),
                    ),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          LabeledField(
            label: 'الغرض / ملاحظة',
            child: TextField(
              controller: _note,
              decoration: fieldDecoration(hint: 'مثال: غداء مع العائلة'),
              onChanged: (v) => values.note = v,
            ),
          ),
        ],
      ),
    );
  }

  Widget _numberField(TextEditingController controller, TransactionField field, void Function(String) assign) {
    return TextField(
      controller: controller,
      keyboardType: const TextInputType.numberWithOptions(decimal: true),
      decoration: fieldDecoration(hint: '0', invalid: _errors.containsKey(field)),
      onChanged: (v) => setState(() {
        assign(v);
        _clearError(field);
      }),
    );
  }

  Widget _voiceSection() {
    final status = _voiceStatus ??
        (_listening
            ? 'أنا أستمع… قل العملية ثم توقف قليلاً'
            : _voiceReady
                ? 'اضغط الميكروفون وتكلم'
                : 'الصوت غير متاح على هذا الجهاز، اكتب الجملة');
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.2),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: Colors.white.withValues(alpha: 0.1)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Material(
                color: _listening ? AppColors.over : AppColors.brand300,
                shape: const CircleBorder(),
                child: InkWell(
                  customBorder: const CircleBorder(),
                  onTap: _voiceReady ? _toggleVoice : null,
                  child: SizedBox(
                    width: 46,
                    height: 46,
                    child: Icon(_listening ? Icons.mic_off_rounded : Icons.mic_rounded,
                        color: _listening ? Colors.white : AppColors.brand950),
                  ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(status,
                        style: TextStyle(
                          fontWeight: FontWeight.w700,
                          color: _voiceStatus != null ? AppColors.rose300 : AppColors.ink,
                        )),
                    const SizedBox(height: 2),
                    Text(
                      _interim.isNotEmpty ? _interim : 'مثال: $_example',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontSize: 12, color: AppColors.subtle),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _transcript,
                  decoration: fieldDecoration(hint: 'أو اكتب الجملة هنا'),
                  onSubmitted: _applyText,
                ),
              ),
              const SizedBox(width: 8),
              IconPill(
                icon: Icons.auto_fix_high_rounded,
                tooltip: 'تعبئة الحقول من النص',
                onPressed: () => _applyText(_transcript.text),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _footer() {
    if (_target != null) {
      if (_confirmDelete) {
        return Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('حذف هذه العملية نهائياً؟ لا يمكن التراجع عنه.',
                textAlign: TextAlign.center, style: TextStyle(color: AppColors.rose200)),
            const SizedBox(height: 10),
            Row(
              children: [
                Expanded(
                  child: PillButton(
                    label: 'تراجع',
                    variant: PillVariant.ghost,
                    block: true,
                    onPressed: _busy ? null : () => setState(() => _confirmDelete = false),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: PillButton(
                    label: 'نعم، احذف',
                    variant: PillVariant.danger,
                    block: true,
                    onPressed: _busy ? null : _remove,
                  ),
                ),
              ],
            ),
          ],
        );
      }
      return Row(
        children: [
          IconPill(
            icon: Icons.delete_outline_rounded,
            tooltip: 'حذف العملية',
            size: 46,
            onPressed: _busy ? null : () => setState(() => _confirmDelete = true),
          ),
          const SizedBox(width: 10),
          PillButton(
            label: 'نسخ',
            icon: Icons.copy_rounded,
            variant: PillVariant.ghost,
            onPressed: _busy ? null : _copyAsNew,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: PillButton(
              label: _busy ? 'جارٍ الحفظ…' : 'حفظ التعديل',
              block: true,
              onPressed: _busy ? null : _save,
            ),
          ),
        ],
      );
    }
    return PillButton(
      label: _busy ? 'جارٍ الحفظ…' : 'حفظ العملية',
      block: true,
      onPressed: _busy ? null : _save,
    );
  }
}

class _SectionLabel extends StatelessWidget {
  const _SectionLabel(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Text(text, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AppColors.ink2)),
    );
  }
}

class _Note extends StatelessWidget {
  const _Note({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 9),
      decoration: BoxDecoration(color: Colors.white.withValues(alpha: 0.05), borderRadius: BorderRadius.circular(12)),
      child: Text(text, style: const TextStyle(fontSize: 12, height: 1.6, color: AppColors.ink2)),
    );
  }
}

class _GroupBox extends StatelessWidget {
  const _GroupBox({required this.label, required this.children, this.trailing, this.hintText});

  final String label;
  final List<Widget> children;
  final Widget? trailing;
  final String? hintText;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.15),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: Colors.white.withValues(alpha: 0.1)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(child: Text(label, style: const TextStyle(fontWeight: FontWeight.w700, color: AppColors.ink2))),
              if (trailing != null) trailing!,
            ],
          ),
          if (hintText != null) ...[
            const SizedBox(height: 4),
            Text(hintText!, style: const TextStyle(fontSize: 12, color: AppColors.subtle)),
          ],
          const SizedBox(height: 12),
          ...children,
        ],
      ),
    );
  }
}

class _CategoryDropdown extends StatelessWidget {
  const _CategoryDropdown({required this.value, required this.options, required this.onChanged});

  final String value;
  final List<String> options;
  final ValueChanged<String> onChanged;

  @override
  Widget build(BuildContext context) {
    final current = options.contains(value) ? value : (options.isEmpty ? null : options.first);
    return InputDecorator(
      decoration: fieldDecoration(),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<String>(
          isExpanded: true,
          value: current,
          dropdownColor: AppColors.sheetBackground,
          items: [
            for (final option in options) DropdownMenuItem(value: option, child: Text(option)),
          ],
          onChanged: (v) {
            if (v != null) onChanged(v);
          },
        ),
      ),
    );
  }
}

/// اختيار العملة بنقرة للّيرة والدولار، و«أخرى» لكتابة اسم العملة
class _CurrencyPicker extends StatelessWidget {
  const _CurrencyPicker({
    required this.label,
    required this.value,
    required this.onChanged,
    required this.controller,
    this.error,
  });

  final String label;
  final String value;
  final ValueChanged<String> onChanged;
  final String? error;

  /// يحمل نص العملة المكتوبة في حالة «أخرى»، ويبقى متزامناً مع القيمة
  final TextEditingController controller;

  static const String _other = '__other__';

  @override
  Widget build(BuildContext context) {
    final selected = (value == baseCurrency || value == usd) ? value : _other;
    return LabeledField(
      label: label,
      error: error,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          SegmentedBox<String>(
            value: selected,
            options: const [
              (value: baseCurrency, label: 'ليرة سورية'),
              (value: usd, label: 'دولار'),
              (value: _other, label: 'أخرى'),
            ],
            onChanged: (next) {
              if (next == _other) {
                controller.text = '';
                onChanged('');
              } else {
                controller.text = next;
                onChanged(next);
              }
            },
          ),
          if (selected == _other) ...[
            const SizedBox(height: 8),
            TextField(
              controller: controller,
              decoration: fieldDecoration(hint: 'اكتب اسم العملة', invalid: error != null),
              onChanged: onChanged,
            ),
          ],
        ],
      ),
    );
  }
}

class _AvailableNote extends StatelessWidget {
  const _AvailableNote({required this.currency, required this.available, required this.over, this.label = 'المتاح في المدخرات'});

  final String currency;
  final double available;
  final bool over;
  final String label;

  @override
  Widget build(BuildContext context) {
    if (currency.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: 8),
      child: Text.rich(
        TextSpan(
          style: TextStyle(fontSize: 12, color: over ? AppColors.rose300 : AppColors.subtle, fontWeight: over ? FontWeight.w600 : FontWeight.w400),
          children: [
            TextSpan(text: '$label: '),
            TextSpan(
              text: '${formatMoney(available)} $currency',
              style: const TextStyle(color: AppColors.ink2),
            ),
            if (over) const TextSpan(text: ' · المبلغ أكبر من المتاح'),
          ],
        ),
      ),
    );
  }
}

class _ItemNote extends StatelessWidget {
  const _ItemNote({required this.name, required this.item});

  final String name;
  final ItemSummary? item;

  @override
  Widget build(BuildContext context) {
    if (name.isEmpty) return const SizedBox.shrink();
    if (item == null) {
      return Text('مخصص جديد: سيُنشأ «$name» بهذه العملية', style: const TextStyle(fontSize: 12, color: AppColors.subtle));
    }
    final current = item!;
    return Text(
      'مخصص «${current.name}»: ${current.count} ${current.count == 1 ? 'عملية' : 'عمليات'} حتى الآن، إجماليها ${formatMoney(current.total)} ل.س',
      style: const TextStyle(fontSize: 12, color: AppColors.subtle),
    );
  }
}
