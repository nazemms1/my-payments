// الألوان والخطوط والسمة، مطابقة لـ src/styles/index.css في نسخة الويب (تصميم أخضر غامق بتأثير الزجاج).
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class AppColors {
  AppColors._();

  static const brand50 = Color(0xFFECFDF5);
  static const brand100 = Color(0xFFD1FAE5);
  static const brand200 = Color(0xFFA7F3D0);
  static const brand300 = Color(0xFF6EE7B7);
  static const brand400 = Color(0xFF34D399);
  static const brand500 = Color(0xFF10B981);
  static const brand600 = Color(0xFF059669);
  static const brand700 = Color(0xFF047857);
  static const brand800 = Color(0xFF065F46);
  static const brand900 = Color(0xFF064E3B);
  static const brand950 = Color(0xFF03271E);

  static const ink = Color(0xFFECFDF5);
  static const ink2 = Color(0xFFC3E6DA);
  static const muted = Color(0xFF92BCAC);
  static const subtle = Color(0xFF6A9A8A);

  static const income = Color(0xFF34D399);
  static const expense = Color(0xFFFB7185);
  static const savings = Color(0xFFFBBF24);
  static const lent = Color(0xFF38BDF8);
  static const borrowed = Color(0xFFFB923C);
  static const over = Color(0xFFF43F5E);
  static const rose300 = Color(0xFFFDA4AF);
  static const rose200 = Color(0xFFFECDD3);

  static const sheetBackground = Color(0xFF052A21);
}

ThemeData buildAppTheme() {
  final base = ThemeData(
    brightness: Brightness.dark,
    useMaterial3: true,
    scaffoldBackgroundColor: Colors.transparent,
    colorScheme: ColorScheme.dark(
      primary: AppColors.brand300,
      onPrimary: AppColors.brand950,
      secondary: AppColors.brand400,
      surface: AppColors.sheetBackground,
      onSurface: AppColors.ink,
      error: AppColors.over,
    ),
  );
  return base.copyWith(
    textTheme: GoogleFonts.ibmPlexSansArabicTextTheme(base.textTheme).apply(
      bodyColor: AppColors.ink,
      displayColor: AppColors.ink,
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: Colors.transparent,
      foregroundColor: AppColors.ink,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
    ),
    bottomSheetTheme: const BottomSheetThemeData(
      backgroundColor: AppColors.sheetBackground,
      surfaceTintColor: Colors.transparent,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: AppColors.brand900,
      contentTextStyle: GoogleFonts.ibmPlexSansArabic(color: AppColors.ink, fontWeight: FontWeight.w600),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    ),
    datePickerTheme: const DatePickerThemeData(backgroundColor: AppColors.sheetBackground),
  );
}

/// خلفية التطبيق: تدرج أخضر غامق مع توهجات خفيفة كما في الويب
class AppBackground extends StatelessWidget {
  const AppBackground({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return DecoratedBox(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFF03271E), Color(0xFF021711)],
        ),
      ),
      child: Stack(
        children: [
          const Positioned(
            top: -160,
            left: -120,
            child: _Glow(color: Color(0x3D10B981), size: 480),
          ),
          const Positioned(
            top: 40,
            right: -180,
            child: _Glow(color: Color(0x2E059669), size: 420),
          ),
          const Positioned(
            bottom: -180,
            left: 0,
            right: 0,
            child: _Glow(color: Color(0x1F34D399), size: 460),
          ),
          child,
        ],
      ),
    );
  }
}

class _Glow extends StatelessWidget {
  const _Glow({required this.color, required this.size});

  final Color color;
  final double size;

  @override
  Widget build(BuildContext context) {
    return IgnorePointer(
      child: Container(
        width: size,
        height: size,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          gradient: RadialGradient(colors: [color, color.withValues(alpha: 0)]),
        ),
      ),
    );
  }
}
