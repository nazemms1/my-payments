// نقطة الدخول: تهيئة Firebase، ثم شاشة الدخول أو التطبيق حسب حالة تسجيل الدخول.
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:provider/provider.dart';

import 'features/auth/login_page.dart';
import 'features/shell/app_shell.dart';
import 'firebase_options.dart';
import 'state/finance_store.dart';
import 'ui/theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
  runApp(const MyPaymentsApp());
}

class MyPaymentsApp extends StatelessWidget {
  const MyPaymentsApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'مصاريفي',
      debugShowCheckedModeBanner: false,
      theme: buildAppTheme(),
      locale: const Locale('ar'),
      supportedLocales: const [Locale('ar')],
      localizationsDelegates: const [
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      builder: (context, child) => Directionality(
        textDirection: TextDirection.rtl,
        child: AppBackground(child: child ?? const SizedBox.shrink()),
      ),
      home: StreamBuilder<User?>(
        stream: FirebaseAuth.instance.authStateChanges(),
        builder: (context, snapshot) {
          final user = snapshot.data;
          if (snapshot.connectionState == ConnectionState.waiting && user == null) {
            return const Scaffold(
              backgroundColor: Colors.transparent,
              body: Center(child: CircularProgressIndicator()),
            );
          }
          if (user == null) return const LoginPage();
          // مخزن واحد لكل جلسة، يُغلق عند تسجيل الخروج
          return ChangeNotifierProvider<FinanceStore>(
            key: ValueKey(user.uid),
            create: (_) => FinanceStore(uid: user.uid, db: FirebaseFirestore.instance),
            child: const AppShell(),
          );
        },
      ),
    );
  }
}
