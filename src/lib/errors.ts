// رسائل خطأ مفهومة للمستخدم بدل رموز Firebase الخام

const AUTH_MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'البريد أو كلمة المرور غير صحيحة',
  'auth/wrong-password': 'كلمة المرور غير صحيحة',
  'auth/user-not-found': 'لا يوجد حساب بهذا البريد',
  'auth/invalid-email': 'صيغة البريد الإلكتروني غير صحيحة',
  'auth/too-many-requests': 'محاولات كثيرة، انتظر قليلاً ثم حاول مرة أخرى',
  'auth/network-request-failed': 'تعذر الاتصال بالإنترنت',
};

function codeOf(err: unknown): string {
  return typeof err === 'object' && err !== null && 'code' in err ? String((err as { code: unknown }).code) : '';
}

export function authErrorMessage(err: unknown): string {
  return AUTH_MESSAGES[codeOf(err)] ?? 'تعذر تسجيل الدخول، حاول مرة أخرى';
}

export function dataErrorMessage(err: unknown): string {
  if (codeOf(err) === 'permission-denied') return 'لا توجد صلاحية. راجع قواعد Firestore في README.md';
  const message = err instanceof Error ? err.message : String(err);
  return `حدث خطأ: ${message}`;
}
