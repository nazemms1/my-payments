// إعدادات Firebase للموبايل، من المشروع نفسه الذي يستخدمه الداشبورد على الويب، فالبيانات واحدة.
// ملاحظة: القيم العامة (apiKey و projectId) نفسها. أما appId الخاص بأندرويد فيجب أن يكون معرّف تطبيق
// Android الحقيقي للحزمة com.mypayments.my_payments. شغّل الأمر التالي مرة واحدة من مجلد Mobile
// ليُحدَّث هذا الملف تلقائياً:
//   flutterfire configure --project=flutter-udemy-49a05
// (انظر README.md القسم «إعداد Firebase للأندرويد»)
import 'package:firebase_core/firebase_core.dart';
import 'package:flutter/foundation.dart' show defaultTargetPlatform, kIsWeb, TargetPlatform;

class DefaultFirebaseOptions {
  DefaultFirebaseOptions._();

  static FirebaseOptions get currentPlatform {
    if (kIsWeb) return web;
    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return android;
      default:
        throw UnsupportedError('هذا التطبيق مخصص للأندرويد، والويب يعمل من مشروع الداشبورد.');
    }
  }

  static const FirebaseOptions web = FirebaseOptions(
    apiKey: 'AIzaSyCMtNQTSJp9S7KKBu11I_IvajAYvnwg1Ew',
    appId: '1:866414384189:web:b9884471b35c8db9320654',
    messagingSenderId: '866414384189',
    projectId: 'flutter-udemy-49a05',
    authDomain: 'flutter-udemy-49a05.firebaseapp.com',
    storageBucket: 'flutter-udemy-49a05.appspot.com',
  );

  // TODO: استبدل appId بمعرّف تطبيق Android الحقيقي عبر flutterfire configure
  static const FirebaseOptions android = FirebaseOptions(
    apiKey: 'AIzaSyCMtNQTSJp9S7KKBu11I_IvajAYvnwg1Ew',
    appId: '1:866414384189:web:b9884471b35c8db9320654',
    messagingSenderId: '866414384189',
    projectId: 'flutter-udemy-49a05',
    storageBucket: 'flutter-udemy-49a05.appspot.com',
  );
}
