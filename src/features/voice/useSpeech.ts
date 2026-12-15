// التعرف على الصوت بالعربية السورية، بالواجهة المعيارية Web Speech API
import { useEffect, useRef, useState } from 'react';
import { APP_SETTINGS } from '../../config/app';

// تعريفات الحد الأدنى التي نستخدمها من الواجهة (غير موجودة في كل مكتبات TypeScript)
interface SpeechAlternative {
  transcript: string;
}
interface SpeechResult {
  isFinal: boolean;
  0: SpeechAlternative;
}
interface SpeechEvent {
  resultIndex: number;
  results: ArrayLike<SpeechResult>;
}
interface SpeechErrorEvent {
  error: string;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechEvent) => void) | null;
  onerror: ((event: SpeechErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}
type SpeechCtor = new () => SpeechRecognitionLike;

export function getSpeechCtor(): SpeechCtor | null {
  const w = window as unknown as { SpeechRecognition?: SpeechCtor; webkitSpeechRecognition?: SpeechCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const SPEECH_ERRORS: Record<string, string> = {
  'not-allowed': 'لم تُمنح صلاحية الميكروفون. اسمح به من إعدادات المتصفح.',
  'service-not-allowed': 'خدمة التعرف على الصوت غير مسموحة في هذا المتصفح.',
  'audio-capture': 'لم يتم العثور على ميكروفون.',
  network: 'التعرف على الصوت يحتاج اتصالاً بالإنترنت.',
};

export interface SpeechOptions {
  /** true: يبقى الاستماع حتى يوقفه المستخدم. false: تنتهي الجلسة بعد عبارة واحدة */
  continuous: boolean;
  /** يُستدعى لكل عبارة مكتملة */
  onFinal: (text: string) => void;
}

export interface SpeechControls {
  supported: boolean;
  listening: boolean;
  /** النص الجاري التقاطه قبل اكتمال العبارة */
  interim: string;
  error: string | null;
  start: () => void;
  stop: () => void;
}

/**
 * يحافظ على الاستماع المتواصل: إن أنهى المتصفح الجلسة بعد وقفة يعيد تشغيلها،
 * ويتوقف فقط بطلب المستخدم أو بعد عدة انتهاءات سريعة متتالية دون التقاط شيء.
 */
export function useSpeech({ continuous, onFinal }: SpeechOptions): SpeechControls {
  const [supported] = useState(() => getSpeechCtor() !== null);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recognizer = useRef<SpeechRecognitionLike | null>(null);
  const active = useRef(false);
  const startedAt = useRef(0);
  const quickEnds = useRef(0);
  const restartTimer = useRef<number | null>(null);
  const onFinalRef = useRef(onFinal);

  useEffect(() => {
    onFinalRef.current = onFinal;
  }, [onFinal]);

  function launch(): void {
    const Ctor = getSpeechCtor();
    if (!Ctor || recognizer.current) return;
    if (restartTimer.current !== null) {
      window.clearTimeout(restartTimer.current);
      restartTimer.current = null;
    }

    const rec = new Ctor();
    rec.lang = APP_SETTINGS.speechLang;
    rec.continuous = continuous;
    rec.interimResults = true;
    recognizer.current = rec;
    active.current = true;
    startedAt.current = Date.now();
    let failed = false;

    rec.onstart = () => {
      if (rec !== recognizer.current) return;
      setListening(true);
      setError(null);
    };

    rec.onresult = (event) => {
      if (rec !== recognizer.current) return;
      let pending = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) onFinalRef.current(result[0].transcript);
        else pending += result[0].transcript;
      }
      setInterim(pending.trim());
    };

    rec.onerror = (event) => {
      if (rec !== recognizer.current) return;
      // no-speech وaborted لا تعنيان فشلاً، فـ onend يتولى الأمر
      if (event.error === 'no-speech' || event.error === 'aborted') return;
      failed = true;
      active.current = false;
      setError(SPEECH_ERRORS[event.error] ?? 'حدث خطأ في التسجيل الصوتي');
    };

    rec.onend = () => {
      if (rec !== recognizer.current) return;
      recognizer.current = null;
      setListening(false);
      setInterim('');

      quickEnds.current = Date.now() - startedAt.current < 1500 ? quickEnds.current + 1 : 0;
      if (!active.current || failed) return;
      if (!continuous) {
        active.current = false;
        return;
      }
      if (quickEnds.current >= 3) {
        active.current = false;
        setError('توقف التعرف على الصوت مراراً. اضغط الميكروفون للمحاولة مرة أخرى.');
        return;
      }
      restartTimer.current = window.setTimeout(() => {
        restartTimer.current = null;
        if (active.current) launch();
      }, 250);
    };

    try {
      rec.start();
    } catch {
      active.current = false;
      recognizer.current = null;
      setError('تعذر بدء التسجيل، اضغط الميكروفون مرة أخرى.');
    }
  }

  function stop(): void {
    active.current = false;
    if (restartTimer.current !== null) {
      window.clearTimeout(restartTimer.current);
      restartTimer.current = null;
    }
    const rec = recognizer.current;
    recognizer.current = null;
    setListening(false);
    setInterim('');
    if (rec) {
      try {
        rec.abort();
      } catch {
        // المتصفح أنهى الجلسة أصلاً
      }
    }
  }

  // إيقاف الاستماع عند إغلاق النافذة التي تستخدمه
  useEffect(() => () => stop(), []);

  return { supported, listening, interim, error, start: launch, stop };
}
