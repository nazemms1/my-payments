// عناصر الواجهة المشتركة، مطابقة لمجلد src/components/ui في نسخة الويب.
import 'package:flutter/material.dart';

import '../domain/finance.dart';
import 'theme.dart';

/// مبلغ بالأرقام اللاتينية، ويليه رمز العملة بخط أصغر
class MoneyText extends StatelessWidget {
  const MoneyText({super.key, required this.value, this.currency, this.style, this.signed = false});

  final double value;
  final String? currency;
  final TextStyle? style;
  final bool signed;

  @override
  Widget build(BuildContext context) {
    final sign = signed && value > 0 ? '+' : '';
    final base = style ?? DefaultTextStyle.of(context).style;
    return Text.rich(
      TextSpan(
        style: base,
        children: [
          TextSpan(text: '$sign${formatMoney(value)}'),
          if (currency != null)
            TextSpan(
              text: ' $currency',
              style: TextStyle(fontSize: (base.fontSize ?? 14) * 0.72, fontWeight: FontWeight.w500, color: AppColors.muted),
            ),
        ],
      ),
      textDirection: TextDirection.ltr,
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
      softWrap: false,
    );
  }
}

/// بطاقة زجاجية: تدرج خفيف وحدود بيضاء شفافة وزوايا مستديرة
class GlassCard extends StatelessWidget {
  const GlassCard({super.key, required this.child, this.padding = const EdgeInsets.all(20), this.onTap});

  final Widget child;
  final EdgeInsets padding;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(24);
    return Container(
      decoration: BoxDecoration(
        borderRadius: radius,
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Colors.white.withValues(alpha: 0.12), Colors.white.withValues(alpha: 0.04)],
        ),
        border: Border.all(color: Colors.white.withValues(alpha: 0.13)),
        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.35), blurRadius: 24, offset: const Offset(0, 12))],
      ),
      child: Material(
        color: Colors.transparent,
        borderRadius: radius,
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap,
          borderRadius: radius,
          child: Padding(padding: padding, child: child),
        ),
      ),
    );
  }
}

/// البطاقة الرئيسية الداكنة (الرصيد)
class HeroCardBox extends StatelessWidget {
  const HeroCardBox({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: AppColors.brand200.withValues(alpha: 0.22)),
        gradient: const LinearGradient(
          begin: Alignment.topRight,
          end: Alignment.bottomLeft,
          colors: [Color(0xFF0A5C45), Color(0xFF065F46), Color(0xFF03382B)],
        ),
        boxShadow: [BoxShadow(color: Colors.black.withValues(alpha: 0.4), blurRadius: 24, offset: const Offset(0, 12))],
      ),
      child: child,
    );
  }
}

/// عنوان بطاقة مع تلميح وإجراء اختياري
class CardHead extends StatelessWidget {
  const CardHead({super.key, required this.title, this.hint, this.action});

  final String title;
  final String? hint;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
                if (hint != null) ...[
                  const SizedBox(height: 2),
                  Text(hint!, style: const TextStyle(fontSize: 12, color: AppColors.subtle)),
                ],
              ],
            ),
          ),
          if (action != null) action!,
        ],
      ),
    );
  }
}

/// لون شريط التقدم حسب نسبة الاستهلاك
enum Tone { ok, warn, danger, over, neutral, brand }

Tone toneForPct(double? pct) {
  if (pct == null) return Tone.neutral;
  if (pct >= 100) return Tone.over;
  if (pct >= 90) return Tone.danger;
  if (pct >= 75) return Tone.warn;
  return Tone.ok;
}

Color toneColor(Tone tone) {
  switch (tone) {
    case Tone.ok:
      return AppColors.brand400;
    case Tone.warn:
      return AppColors.savings;
    case Tone.danger:
      return AppColors.borrowed;
    case Tone.over:
      return AppColors.over;
    case Tone.brand:
      return AppColors.brand300;
    case Tone.neutral:
      return AppColors.subtle;
  }
}

/// شريط تقدم بنسبة مئوية
class AppProgressBar extends StatelessWidget {
  const AppProgressBar({super.key, required this.value, this.tone = Tone.ok, this.height = 8});

  final double value;
  final Tone tone;
  final double height;

  @override
  Widget build(BuildContext context) {
    final fraction = (value / 100).clamp(0.0, 1.0).toDouble();
    return ClipRRect(
      borderRadius: BorderRadius.circular(999),
      child: Container(
        height: height,
        color: Colors.black.withValues(alpha: 0.35),
        child: Align(
          alignment: AlignmentDirectional.centerStart,
          child: FractionallySizedBox(
            widthFactor: fraction,
            child: Container(color: toneColor(tone)),
          ),
        ),
      ),
    );
  }
}

/// كبسولة حالة صغيرة
class StatusPill extends StatelessWidget {
  const StatusPill({super.key, required this.tone, required this.label});

  final Tone tone;
  final String label;

  @override
  Widget build(BuildContext context) {
    final color = toneColor(tone);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.16),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: color.withValues(alpha: 0.4)),
      ),
      child: Text(label, style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700, color: color)),
    );
  }
}

enum PillVariant { primary, ghost, danger }

/// زر كبسولي بثلاثة أنماط، كما في الويب
class PillButton extends StatelessWidget {
  const PillButton({
    super.key,
    required this.label,
    this.icon,
    this.onPressed,
    this.variant = PillVariant.primary,
    this.small = false,
    this.block = false,
  });

  final String label;
  final IconData? icon;
  final VoidCallback? onPressed;
  final PillVariant variant;
  final bool small;
  final bool block;

  @override
  Widget build(BuildContext context) {
    final enabled = onPressed != null;
    final Color fg;
    final Decoration decoration;
    switch (variant) {
      case PillVariant.primary:
        fg = AppColors.brand950;
        decoration = BoxDecoration(
          borderRadius: BorderRadius.circular(999),
          gradient: const LinearGradient(colors: [AppColors.brand300, AppColors.brand400]),
          boxShadow: [BoxShadow(color: AppColors.brand400.withValues(alpha: 0.35), blurRadius: 18, offset: const Offset(0, 8))],
        );
      case PillVariant.danger:
        fg = Colors.white;
        decoration = BoxDecoration(
          borderRadius: BorderRadius.circular(999),
          gradient: const LinearGradient(colors: [Color(0xFFFB7185), Color(0xFFE11D48)]),
        );
      case PillVariant.ghost:
        fg = AppColors.ink;
        decoration = BoxDecoration(
          borderRadius: BorderRadius.circular(999),
          color: Colors.white.withValues(alpha: 0.06),
          border: Border.all(color: AppColors.brand200.withValues(alpha: 0.2)),
        );
    }

    final content = Row(
      mainAxisSize: block ? MainAxisSize.max : MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (icon != null) ...[Icon(icon, size: small ? 16 : 18, color: fg), const SizedBox(width: 6)],
        Flexible(
          child: Text(
            label,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(color: fg, fontWeight: FontWeight.w700, fontSize: small ? 13 : 15),
          ),
        ),
      ],
    );

    return Opacity(
      opacity: enabled ? 1 : 0.5,
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(999),
          onTap: onPressed,
          child: Ink(
            decoration: decoration,
            child: Container(
              constraints: BoxConstraints(minHeight: small ? 36 : 46),
              padding: EdgeInsets.symmetric(horizontal: small ? 14 : 20, vertical: small ? 8 : 12),
              child: content,
            ),
          ),
        ),
      ),
    );
  }
}

/// زر أيقونة دائري زجاجي
class IconPill extends StatelessWidget {
  const IconPill({super.key, required this.icon, required this.tooltip, this.onPressed, this.size = 40});

  final IconData icon;
  final String tooltip;
  final VoidCallback? onPressed;
  final double size;

  @override
  Widget build(BuildContext context) {
    return Tooltip(
      message: tooltip,
      child: Material(
        color: Colors.white.withValues(alpha: 0.06),
        shape: CircleBorder(side: BorderSide(color: AppColors.brand200.withValues(alpha: 0.14))),
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: onPressed,
          child: SizedBox(
            width: size,
            height: size,
            child: Icon(icon, size: size * 0.45, color: AppColors.ink2),
          ),
        ),
      ),
    );
  }
}

/// شريحة قابلة للاختيار، كما في الويب (chip)
class ChoiceChipBox extends StatelessWidget {
  const ChoiceChipBox({super.key, required this.label, required this.selected, required this.onTap, this.count});

  final String label;
  final bool selected;
  final VoidCallback onTap;
  final int? count;

  @override
  Widget build(BuildContext context) {
    final fg = selected ? AppColors.brand950 : AppColors.ink2;
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(999),
        onTap: onTap,
        child: Ink(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(999),
            color: selected ? AppColors.brand300 : Colors.white.withValues(alpha: 0.06),
            border: Border.all(color: selected ? Colors.transparent : AppColors.brand200.withValues(alpha: 0.14)),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(label, style: TextStyle(color: fg, fontSize: 13.5, fontWeight: selected ? FontWeight.w700 : FontWeight.w500)),
                if (count != null) ...[
                  const SizedBox(width: 6),
                  Text('$count', style: TextStyle(color: fg.withValues(alpha: 0.7), fontSize: 12)),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// مجموعة تبديل من خيارات (Segmented) بالأسلوب الزجاجي
class SegmentedBox<T> extends StatelessWidget {
  const SegmentedBox({super.key, required this.value, required this.options, required this.onChanged});

  final T value;
  final List<({T value, String label})> options;
  final ValueChanged<T> onChanged;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: Colors.black.withValues(alpha: 0.25),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: Colors.white.withValues(alpha: 0.08)),
      ),
      child: Row(
        children: [
          for (final option in options)
            Expanded(
              child: GestureDetector(
                onTap: () => onChanged(option.value),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 160),
                  padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: option.value == value ? AppColors.brand300 : Colors.transparent,
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    option.label,
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: option.value == value ? FontWeight.w700 : FontWeight.w500,
                      color: option.value == value ? AppColors.brand950 : AppColors.ink2,
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// عنوان حقل مع الإدخال وخطأ اختياري وتلميح
class LabeledField extends StatelessWidget {
  const LabeledField({super.key, required this.label, required this.child, this.error, this.hint});

  final String label;
  final Widget child;
  final String? error;
  final Widget? hint;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(bottom: 6, right: 2, left: 2),
          child: Text(label, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600, color: AppColors.ink2)),
        ),
        child,
        if (error != null)
          Padding(
            padding: const EdgeInsets.only(top: 6, right: 2),
            child: Text(error!, style: const TextStyle(fontSize: 12, color: AppColors.rose300)),
          )
        else if (hint != null)
          Padding(padding: const EdgeInsets.only(top: 6, right: 2), child: hint!),
      ],
    );
  }
}

/// تنسيق حقل إدخال بنمط الويب
InputDecoration fieldDecoration({String? hint, bool invalid = false, Widget? suffix}) {
  final border = OutlineInputBorder(
    borderRadius: BorderRadius.circular(14),
    borderSide: BorderSide(color: invalid ? AppColors.rose300 : AppColors.brand200.withValues(alpha: 0.16)),
  );
  return InputDecoration(
    hintText: hint,
    hintStyle: const TextStyle(color: AppColors.subtle),
    filled: true,
    fillColor: const Color(0xFF021812).withValues(alpha: 0.6),
    isDense: true,
    contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
    border: border,
    enabledBorder: border,
    focusedBorder: OutlineInputBorder(
      borderRadius: BorderRadius.circular(14),
      borderSide: const BorderSide(color: AppColors.brand400, width: 1.4),
    ),
    suffixIcon: suffix,
  );
}

/// حالة فارغة مع رسالة وإجراء اختياري
class EmptyStateBox extends StatelessWidget {
  const EmptyStateBox({super.key, required this.message, this.action});

  final String message;
  final Widget? action;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 28),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(message, textAlign: TextAlign.center, style: const TextStyle(color: AppColors.subtle, fontSize: 14)),
          if (action != null) ...[const SizedBox(height: 14), action!],
        ],
      ),
    );
  }
}

/// يكتب رسالة قصيرة أسفل الشاشة
void showToast(BuildContext context, String message, {bool error = false}) {
  final messenger = ScaffoldMessenger.maybeOf(context);
  messenger?.hideCurrentSnackBar();
  messenger?.showSnackBar(
    SnackBar(
      content: Text(message),
      backgroundColor: error ? const Color(0xFF7F1D1D) : null,
      duration: const Duration(seconds: 3),
    ),
  );
}
