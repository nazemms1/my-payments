// إعدادات عامة للتطبيق
export const APP_SETTINGS = {
  // العملة الأساسية لكل الإجماليات
  baseCurrency: 'ليرة سورية',
  // العملات التي يقبلها الإدخال
  currencies: ['ليرة سورية', 'دولار'] as const,
  // لهجة التعرف على الصوت
  speechLang: 'ar-SY',
} as const;
