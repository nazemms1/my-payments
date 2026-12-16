// ============================================================
//  إعدادات التطبيق — هذا هو الملف الوحيد الذي تحتاج تعديله
// ============================================================

// 1) إعدادات Firebase:
//    Firebase Console → Project settings → General → Your apps → Web app → firebaseConfig
//    انسخ القيم هنا واستبدل كل نص "PASTE_..."
export const firebaseConfig = {
  apiKey: 'AIzaSyCMtNQTSJp9S7KKBu11I_IvajAYvnwg1Ew',
  authDomain: 'flutter-udemy-49a05.firebaseapp.com',
  projectId: 'flutter-udemy-49a05',
  storageBucket: 'flutter-udemy-49a05.appspot.com',
  messagingSenderId: '866414384189',
  appId: '1:866414384189:web:b9884471b35c8db9320654',
};

// 2) إعدادات عامة
export const APP_SETTINGS = {
  // العملة الافتراضية عند عدم ذكر عملة في الكلام (غيّرها لعملتك)
  defaultCurrency: 'ليرة سورية',

  // العملتان المستخدمتان: الليرة السورية والدولار
  currencies: ['ليرة سورية', 'دولار'],

  // لهجة التعرف على الصوت: العربية السورية
  speechLang: 'ar-SY',
};
