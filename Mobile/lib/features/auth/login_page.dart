// تسجيل الدخول بالبريد وكلمة المرور. لا توجد شاشة إنشاء حساب عمداً، الحسابات تُنشأ من لوحة Firebase.
// ترجمة لـ src/features/auth/LoginPage.tsx.
import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter/material.dart';

import '../../ui/theme.dart';
import '../../ui/widgets.dart';

class LoginPage extends StatefulWidget {
  const LoginPage({super.key});

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _email = TextEditingController();
  final _password = TextEditingController();
  String? _error;
  bool _busy = false;

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final email = _email.text.trim();
    if (email.isEmpty || _password.text.isEmpty) {
      setState(() => _error = 'أدخل البريد الإلكتروني وكلمة المرور');
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await FirebaseAuth.instance.signInWithEmailAndPassword(email: email, password: _password.text);
      // تنتقل الشاشة تلقائياً عبر authStateChanges في main.dart
    } on FirebaseAuthException catch (e) {
      if (!mounted) return;
      setState(() {
        _error = authErrorMessage(e.code);
        _busy = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _error = 'تعذّر تسجيل الدخول. تحقق من الاتصال وحاول مجدداً.';
        _busy = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 28),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: HeroCardBox(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Container(
                          width: 56,
                          height: 56,
                          decoration: BoxDecoration(
                            color: AppColors.brand300,
                            borderRadius: BorderRadius.circular(16),
                          ),
                          child: const Icon(Icons.account_balance_wallet_rounded, color: AppColors.brand950, size: 30),
                        ),
                        const SizedBox(width: 16),
                        const Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('مصاريفي', style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800)),
                              SizedBox(height: 2),
                              Text(
                                'تتبّع دخلك ومصاريفك وديونك في مكان واحد',
                                style: TextStyle(fontSize: 13, color: Colors.white70),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 30),
                    LabeledField(
                      label: 'البريد الإلكتروني',
                      child: TextField(
                        controller: _email,
                        keyboardType: TextInputType.emailAddress,
                        autofillHints: const [AutofillHints.username],
                        textDirection: TextDirection.ltr,
                        decoration: fieldDecoration(),
                      ),
                    ),
                    const SizedBox(height: 18),
                    LabeledField(
                      label: 'كلمة المرور',
                      child: TextField(
                        controller: _password,
                        obscureText: true,
                        autofillHints: const [AutofillHints.password],
                        textDirection: TextDirection.ltr,
                        onSubmitted: (_) => _submit(),
                        decoration: fieldDecoration(),
                      ),
                    ),
                    if (_error != null) ...[
                      const SizedBox(height: 16),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                        decoration: BoxDecoration(
                          color: AppColors.over.withValues(alpha: 0.15),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: AppColors.over.withValues(alpha: 0.3)),
                        ),
                        child: Text(_error!, style: const TextStyle(color: AppColors.rose200, fontSize: 14)),
                      ),
                    ],
                    const SizedBox(height: 26),
                    PillButton(
                      label: _busy ? 'جارٍ الدخول…' : 'تسجيل الدخول',
                      block: true,
                      onPressed: _busy ? null : _submit,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// رسالة خطأ تسجيل الدخول بالعربية
String authErrorMessage(String code) {
  switch (code) {
    case 'invalid-email':
      return 'البريد الإلكتروني غير صحيح.';
    case 'user-disabled':
      return 'هذا الحساب موقوف.';
    case 'user-not-found':
    case 'wrong-password':
    case 'invalid-credential':
    case 'INVALID_LOGIN_CREDENTIALS':
      return 'البريد أو كلمة المرور غير صحيحة.';
    case 'too-many-requests':
      return 'محاولات كثيرة، انتظر قليلاً ثم حاول مجدداً.';
    case 'network-request-failed':
      return 'تعذّر الاتصال بالإنترنت.';
    default:
      return 'تعذّر تسجيل الدخول. حاول مجدداً.';
  }
}
