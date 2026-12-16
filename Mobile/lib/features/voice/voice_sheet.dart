// التسجيل الصوتي المتواصل: كل عبارة تصبح مسودة يختار المستخدم نوعها ويعدّلها، ثم تُحفظ كل المسودات الصالحة دفعة واحدة.
// ترجمة لـ VoiceSheet.tsx.
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../domain/finance.dart';
import '../../domain/models.dart';
import '../../domain/parser.dart';
import '../../domain/transaction_form.dart';
import '../../state/finance_store.dart';
import '../../ui/app_sheet.dart';
import '../../ui/theme.dart';
import '../../ui/widgets.dart';
import '../common/format.dart';
import 'speech_service.dart';

class _Draft {
  _Draft({required this.id, required this.raw, required this.values});

  final int id;
  final String raw;
  final TransactionFormValues values;
  String? error;
}

const List<({TxType value, String label})> _typeOptions = [
  (value: TxType.expense, label: 'مصروف'),
  (value: TxType.income, label: 'دخل'),
  (value: TxType.exchange, label: 'صرف عملة'),
  (value: TxType.savings, label: 'مدخرات'),
];

Future<void> openVoiceSheet(BuildContext context, {required FinanceStore store}) {
  return showAppSheet<void>(
    context,
    store: store,
    title: 'تسجيل صوتي',
    builder: (_) => const _VoiceBody(),
  );
}

class _VoiceBody extends StatefulWidget {
  const _VoiceBody();

  @override
  State<_VoiceBody> createState() => _VoiceBodyState();
}

class _VoiceBodyState extends State<_VoiceBody> {
  final SpeechService _speech = SpeechService();
  final List<_Draft> _drafts = [];
  int _nextId = 0;
  String _interim = '';
  String? _error;
  bool _ready = false;
  bool _busy = false;
  bool _listening = false;

  @override
  void initState() {
    super.initState();
    _startUp();
  }

  Future<void> _startUp() async {
    final ok = await _speech.init(onError: (message) {
      if (mounted) setState(() => _error = _speechErrorText(message));
    });
    if (!mounted) return;
    setState(() => _ready = ok);
    if (ok) await _listen();
  }

  @override
  void dispose() {
    _speech.cancel();
    super.dispose();
  }

  Future<void> _listen() async {
    setState(() {
      _listening = true;
      _error = null;
    });
    await _speech.start(
      continuous: true,
      onText: (text) {
        if (mounted) setState(() => _interim = text);
      },
      onFinal: (text) {
        if (!mounted) return;
        setState(() => _interim = '');
        _addDraft(text);
      },
    );
  }

  Future<void> _toggle() async {
    if (_listening) {
      await _speech.stop();
      if (mounted) setState(() => _listening = false);
    } else {
      await _listen();
    }
  }

  void _addDraft(String text) {
    final raw = text.trim();
    if (raw.isEmpty) return;
    final store = context.read<FinanceStore>();
    final parsed = parseTransaction(raw);
    final values = valuesFromParsed(parsed, store.view.settings.fxRate, DateTime.now());
    setState(() {
      _nextId += 1;
      _drafts.insert(0, _Draft(id: _nextId, raw: raw, values: values));
    });
  }

  void _remove(_Draft draft) => setState(() => _drafts.remove(draft));

  Future<void> _save() async {
    final store = context.read<FinanceStore>();
    final ready = <TransactionInput>[];
    final pending = <_Draft>[];
    for (final draft in _drafts) {
      final built = buildTransaction(draft.values, draft.values.date);
      if (built.ok) {
        ready.add(built.value!);
      } else {
        draft.error = built.error;
        pending.add(draft);
      }
    }

    if (ready.isEmpty) {
      setState(() {});
      showToast(context, 'أكمل البيانات الناقصة في البطاقات المعلّمة', error: true);
      return;
    }

    setState(() => _busy = true);
    try {
      await store.repo.createTransactions(store.uid, ready);
      store.setMonth(monthKeyOf(ready.last.date));
      if (!mounted) return;
      if (pending.isEmpty) {
        showToast(context, 'تم حفظ ${ready.length} ${ready.length == 1 ? 'عملية' : 'عمليات'} ✓');
        Navigator.of(context).pop();
      } else {
        setState(() {
          _drafts
            ..clear()
            ..addAll(pending);
          _busy = false;
        });
        showToast(context, 'حُفظت ${ready.length}، وبقيت ${pending.length} تحتاج استكمالاً', error: true);
      }
    } catch (_) {
      if (!mounted) return;
      setState(() => _busy = false);
      showToast(context, 'تعذّر الحفظ. تحقق من الاتصال وحاول مجدداً.', error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final status = _error ??
        (_listening
            ? 'أنا أستمع… قل العملية ثم توقف قليلاً'
            : (_ready ? 'توقف التسجيل. اضغط الميكروفون للمتابعة' : 'جارٍ تجهيز الميكروفون…'));
    final count = _drafts.length;

    return SheetScaffold(
      footer: PillButton(
        label: count == 0 ? 'لا توجد عمليات بعد' : 'حفظ $count ${count == 1 ? 'عملية' : 'عمليات'}',
        block: true,
        onPressed: (_busy || count == 0) ? null : _save,
      ),
      body: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: Colors.black.withValues(alpha: 0.2),
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: Colors.white.withValues(alpha: 0.1)),
            ),
            child: Row(
              children: [
                Material(
                  color: _listening ? AppColors.over : AppColors.brand300,
                  shape: const CircleBorder(),
                  child: InkWell(
                    customBorder: const CircleBorder(),
                    onTap: (_ready && !_busy) ? _toggle : null,
                    child: SizedBox(
                      width: 56,
                      height: 56,
                      child: Icon(
                        _listening ? Icons.mic_off : Icons.mic,
                        color: _listening ? Colors.white : AppColors.brand950,
                      ),
                    ),
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(status,
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w700,
                            color: _error != null ? AppColors.rose300 : AppColors.ink,
                          )),
                      const SizedBox(height: 4),
                      Text(_interim, style: const TextStyle(fontSize: 14, color: AppColors.brand200)),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          const Text(
            'قل كل عملية بجملة، مثل: «صرفت خمسة وعشرين ليرة على الغداء»، وتوقف قليلاً. تُضاف كل عملية هنا، فتختار نوعها '
            'وتعدّل ما يلزم، ثم تحفظ الكل مرة واحدة.',
            style: TextStyle(fontSize: 12, height: 1.7, color: AppColors.muted),
          ),
          const SizedBox(height: 14),
          if (_drafts.isEmpty)
            Container(
              padding: const EdgeInsets.symmetric(vertical: 24),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                border: Border.all(color: Colors.white24),
                borderRadius: BorderRadius.circular(18),
              ),
              child: const Text('لم تُضف أي عملية بعد. ابدأ بالكلام.',
                  style: TextStyle(fontSize: 13, color: AppColors.subtle)),
            ),
          for (final draft in _drafts) ...[
            _DraftCard(
              key: ValueKey(draft.id),
              draft: draft,
              fxRate: context.read<FinanceStore>().view.settings.fxRate,
              onChanged: () => setState(() {}),
              onRemove: () => _remove(draft),
            ),
            const SizedBox(height: 12),
          ],
        ],
      ),
    );
  }
}

String _speechErrorText(String code) {
  switch (code) {
    case 'error_permission':
    case 'error_insufficient_permissions':
      return 'لم تُمنح صلاحية الميكروفون. اسمح به من إعدادات التطبيق.';
    case 'error_network':
    case 'error_network_timeout':
      return 'التعرف على الصوت يحتاج اتصالاً بالإنترنت.';
    case 'error_language_unavailable':
    case 'error_language_not_supported':
      return 'اللغة العربية غير متاحة في خدمة التعرف على هذا الجهاز.';
    default:
      return 'تعذّر التعرف على الصوت. حاول مجدداً.';
  }
}

class _DraftCard extends StatefulWidget {
  const _DraftCard({
    super.key,
    required this.draft,
    required this.fxRate,
    required this.onChanged,
    required this.onRemove,
  });

  final _Draft draft;
  final double fxRate;
  final VoidCallback onChanged;
  final VoidCallback onRemove;

  @override
  State<_DraftCard> createState() => _DraftCardState();
}

class _DraftCardState extends State<_DraftCard> {
  late final _amount = TextEditingController(text: widget.draft.values.amount);
  late final _currency = TextEditingController(text: widget.draft.values.currency);
  late final _rate = TextEditingController(text: widget.draft.values.rate);
  late final _toAmount = TextEditingController(text: widget.draft.values.toAmount);
  late final _toCurrency = TextEditingController(text: widget.draft.values.toCurrency);
  late final _note = TextEditingController(text: widget.draft.values.note);

  @override
  void dispose() {
    _amount.dispose();
    _currency.dispose();
    _rate.dispose();
    _toAmount.dispose();
    _toCurrency.dispose();
    _note.dispose();
    super.dispose();
  }

  TransactionFormValues get v => widget.draft.values;

  void _setType(TxType type) {
    // إن لم تكن الفئة الحالية من فئات النوع الجديد، تُختار أخرى الفئات
    final options = categoriesFor(type);
    if (!options.contains(v.category)) v.category = options.isNotEmpty ? options.last : '';
    v.type = type;
    widget.draft.error = null;
    widget.onChanged();
  }

  void _touch() {
    widget.draft.error = null;
    widget.onChanged();
  }

  @override
  Widget build(BuildContext context) {
    final isUsd = v.currency.trim() == usd;
    final hasReceived = v.type == TxType.savings || v.type == TxType.exchange;
    final base = isUsd ? baseHint(v.amount, v.currency, v.rate) : null;
    final categories = categoriesFor(v.type);
    final error = widget.draft.error;

    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.2),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: error != null ? AppColors.over.withValues(alpha: 0.5) : Colors.white10),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text('«${widget.draft.raw}»',
                    maxLines: 2, overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 13, color: AppColors.muted)),
              ),
              IconButton(
                tooltip: 'حذف هذه العملية',
                icon: const Icon(Icons.delete_outline, size: 20, color: AppColors.subtle),
                onPressed: widget.onRemove,
              ),
            ],
          ),
          const SizedBox(height: 8),
          SegmentedBox<TxType>(
            value: v.type,
            options: _typeOptions,
            onChanged: _setType,
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                flex: 14,
                child: LabeledField(
                  label: 'المبلغ',
                  child: TextField(
                    controller: _amount,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    decoration: fieldDecoration(hint: '0'),
                    onChanged: (t) {
                      v.amount = t;
                      _touch();
                    },
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                flex: 10,
                child: LabeledField(
                  label: 'العملة',
                  child: TextField(
                    controller: _currency,
                    decoration: fieldDecoration(),
                    onChanged: (t) {
                      v.currency = t;
                      _touch();
                    },
                  ),
                ),
              ),
            ],
          ),
          if (isUsd) ...[
            const SizedBox(height: 12),
            LabeledField(
              label: 'سعر الصرف (ل.س لكل دولار)',
              hint: base != null
                  ? Text('يساوي ${formatMoney(base)} ل.س',
                      style: const TextStyle(fontSize: 12, color: AppColors.subtle))
                  : null,
              child: TextField(
                controller: _rate,
                keyboardType: const TextInputType.numberWithOptions(decimal: true),
                decoration: fieldDecoration(),
                onChanged: (t) {
                  v.rate = t;
                  _touch();
                },
              ),
            ),
          ],
          if (hasReceived) ...[
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  flex: 14,
                  child: LabeledField(
                    label: 'المبلغ المستلم',
                    child: TextField(
                      controller: _toAmount,
                      keyboardType: const TextInputType.numberWithOptions(decimal: true),
                      decoration: fieldDecoration(),
                      onChanged: (t) {
                        v.toAmount = t;
                        _touch();
                      },
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  flex: 10,
                  child: LabeledField(
                    label: 'عملة المستلم',
                    child: TextField(
                      controller: _toCurrency,
                      decoration: fieldDecoration(),
                      onChanged: (t) {
                        v.toCurrency = t;
                        _touch();
                      },
                    ),
                  ),
                ),
              ],
            ),
          ],
          const SizedBox(height: 12),
          LabeledField(
            label: 'التصنيف',
            child: DropdownButtonFormField<String>(
              // ignore: deprecated_member_use
              value: categories.contains(v.category) ? v.category : null,
              isExpanded: true,
              dropdownColor: AppColors.sheetBackground,
              decoration: fieldDecoration(),
              items: [
                for (final c in categories) DropdownMenuItem(value: c, child: Text(c)),
              ],
              onChanged: (value) {
                if (value == null) return;
                v.category = value;
                _touch();
              },
            ),
          ),
          const SizedBox(height: 12),
          LabeledField(
            label: 'الغرض',
            child: TextField(
              controller: _note,
              decoration: fieldDecoration(),
              onChanged: (t) {
                v.note = t;
                _touch();
              },
            ),
          ),
          if (error != null) ...[
            const SizedBox(height: 10),
            Text(error, style: const TextStyle(fontSize: 13, color: AppColors.rose300)),
          ],
        ],
      ),
    );
  }
}
