// رسائل خطأ مفهومة للمستخدم بدل رموز Firebase الخام، بالنصوص نفسها في تطبيق الموبايل

/** رسالة واحدة للبريد وكلمة المرور، فلا تكشف هل للبريد حساب أم لا */
const WRONG_CREDENTIALS = 'البريد أو كلمة المرور غير صحيحة.';

const AUTH_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': WRONG_CREDENTIALS,
  'auth/wrong-password': WRONG_CREDENTIALS,
  'auth/user-not-found': WRONG_CREDENTIALS,
  'auth/invalid-email': 'البريد الإلكتروني غير صحيح.',
  'auth/user-disabled': 'هذا الحساب موقوف.',
  'auth/too-many-requests': 'محاولات كثيرة، انتظر قليلاً ثم حاول مجدداً.',
  'auth/network-request-failed': 'تعذّر الاتصال بالإنترنت.',
};

const OFFLINE = 'تعذّر الاتصال بالإنترنت. تحقق من الشبكة وحاول مجدداً.';

const DATA_MESSAGES: Record<string, string> = {
  'permission-denied': 'لا توجد صلاحية. تأكد من تسجيل الدخول ومن نشر قواعد Firestore.',
  unavailable: OFFLINE,
  'network-request-failed': OFFLINE,
};

function codeOf(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
}

export function authErrorMessage(err: unknown, fallback = 'تعذّر تسجيل الدخول. حاول مجدداً.'): string {
  return AUTH_MESSAGES[codeOf(err)] ?? fallback;
}

export function dataErrorMessage(err: unknown): string {
  return DATA_MESSAGES[codeOf(err)] ?? 'حدث خطأ أثناء الاتصال بقاعدة البيانات.';
}
