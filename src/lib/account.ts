// ما يظهر من الحساب في الواجهة، من بريده وحده

/** حرف الصورة الرمزية: أول حرف من البريد، أو علامة استفهام إن غاب */
export function accountInitial(email: string | null | undefined): string {
  const [first] = email?.trim() ?? '';
  return first ? first.toUpperCase() : '؟';
}

/** الاسم الظاهر: ما قبل @ في البريد */
export function accountName(email: string | null | undefined): string {
  const value = email?.trim() ?? '';
  if (!value) return 'حسابي';
  const at = value.indexOf('@');
  return at > 0 ? value.slice(0, at) : value;
}
