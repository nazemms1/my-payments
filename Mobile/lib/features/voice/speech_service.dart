// التعرف على الكلام بالعربية. ترجمة لـ src/features/voice/useSpeech.ts باستخدام حزمة speech_to_text
import 'package:speech_to_text/speech_to_text.dart';
import 'package:speech_to_text/speech_recognition_result.dart';

class SpeechService {
  final SpeechToText _stt = SpeechToText();
  bool _ready = false;
  String? _localeId;

  /// هل الجهاز يدعم التعرف على الكلام
  bool get supported => _ready;

  bool get listening => _stt.isListening;

  /// يهيّئ المحرّك ويختار لهجة عربية متاحة، ويعيد true إن كان جاهزاً
  Future<bool> init({void Function(String message)? onError}) async {
    if (_ready) return true;
    _ready = await _stt.initialize(onError: (error) => onError?.call(error.errorMsg), onStatus: (_) {});
    if (_ready) {
      final locales = await _stt.locales();
      String? pick;
      for (final locale in locales) {
        final id = locale.localeId.replaceAll('-', '_');
        if (id == 'ar_SY') {
          pick = locale.localeId;
          break;
        }
        if (pick == null && id.startsWith('ar')) pick = locale.localeId;
      }
      _localeId = pick;
    }
    return _ready;
  }

  /// يبدأ الاستماع، ويستدعي onText بالنص كلما تغيّر، وonFinal حين ينتهي المقطع
  Future<void> start({
    required void Function(String text) onText,
    required void Function(String text) onFinal,
    bool continuous = false,
  }) async {
    await _stt.listen(
      localeId: _localeId,
      listenFor: continuous ? const Duration(minutes: 10) : const Duration(seconds: 30),
      pauseFor: continuous ? const Duration(seconds: 6) : const Duration(seconds: 3),
      listenOptions: SpeechListenOptions(partialResults: true, cancelOnError: false),
      onResult: (SpeechRecognitionResult result) {
        onText(result.recognizedWords);
        if (result.finalResult) onFinal(result.recognizedWords);
      },
    );
  }

  Future<void> stop() => _stt.stop();

  Future<void> cancel() => _stt.cancel();
}
