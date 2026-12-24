// التعرف على الصوت بالعربية السورية، بالواجهة المعيارية Web Speech API
import { useEffect, useRef, useState } from 'react';
import { nextSpeechLang, SPEECH_LANGS, speechErrorMessage } from '../../lib/speech';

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
  const lang = useRef<string>(SPEECH_LANGS[0]);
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
    rec.lang = lang.current;
    rec.continuous = continuous;
    rec.interimResults = true;
    recognizer.current = rec;
    active.current = true;
    startedAt.current = Date.now();
    let failed = false;
    let switchedLang = false;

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
      const fallback = event.error === 'language-not-supported' ? nextSpeechLang(lang.current) : null;
      if (fallback) {
        // المتصفح لا يعرف هذه اللهجة: نعيد المحاولة بالتالية بعد أن تنتهي الجلسة
        lang.current = fallback;
        switchedLang = true;
        return;
      }
      failed = true;
      active.current = false;
      setError(speechErrorMessage(event.error));
    };

    rec.onend = () => {
      if (rec !== recognizer.current) return;
      recognizer.current = null;
      setListening(false);
      setInterim('');

      if (switchedLang && active.current) {
        launch();
        return;
      }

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
