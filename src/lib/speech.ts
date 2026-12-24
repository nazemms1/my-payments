// لهجات التعرف على الصوت ورسائل أخطائه

/**
 * اللهجات بترتيب تفضيل تطبيق الموبايل: السورية، ثم السعودية، ثم أي عربية.
 * المتصفح لا يعطي قائمة لغاته كما يعطيها الهاتف، فنجرّب التالية حين يرفض واحدة منها.
 */
export const SPEECH_LANGS = ['ar-SY', 'ar-SA', 'ar'] as const;

/** اللهجة التالية بعد رفض المتصفح للحالية، أو null إن انتهت القائمة */
export function nextSpeechLang(current: string): string | null {
  const index = SPEECH_LANGS.findIndex((lang) => lang === current);
  return SPEECH_LANGS[index + 1] ?? null;
}

const MESSAGES: Record<string, string> = {
  'not-allowed': 'لم تُمنح صلاحية الميكروفون. اسمح به من إعدادات المتصفح.',
  'service-not-allowed': 'خدمة التعرف على الصوت غير مسموحة في هذا المتصفح.',
  'language-not-supported': 'اللغة العربية غير متاحة في خدمة التعرف على هذا الجهاز.',
  'audio-capture': 'لم يتم العثور على ميكروفون.',
  network: 'التعرف على الصوت يحتاج اتصالاً بالإنترنت.',
};

export function speechErrorMessage(code: string): string {
  return MESSAGES[code] ?? 'حدث خطأ في التسجيل الصوتي';
}
