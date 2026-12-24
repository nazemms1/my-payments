// رسائل الخطأ وبيانات الحساب والتعرف على الصوت: النصوص نفسها في تطبيق الموبايل
import { test } from 'vitest';
import assert from 'node:assert/strict';
import { accountInitial, accountName } from '../src/lib/account';
import { authErrorMessage, dataErrorMessage } from '../src/lib/errors';
import { nextSpeechLang, speechErrorMessage, SPEECH_LANGS } from '../src/lib/speech';

const withCode = (code: string) => Object.assign(new Error('raw firebase text'), { code });

test('أخطاء تسجيل الدخول: البريد وكلمة المرور الخاطئان برسالة واحدة لا تكشف أيهما الخطأ', () => {
  const same = 'البريد أو كلمة المرور غير صحيحة.';
  assert.equal(authErrorMessage(withCode('auth/user-not-found')), same);
  assert.equal(authErrorMessage(withCode('auth/wrong-password')), same);
  assert.equal(authErrorMessage(withCode('auth/invalid-credential')), same);
});

test('أخطاء تسجيل الدخول الأخرى', () => {
  assert.equal(authErrorMessage(withCode('auth/invalid-email')), 'البريد الإلكتروني غير صحيح.');
  assert.equal(authErrorMessage(withCode('auth/user-disabled')), 'هذا الحساب موقوف.');
  assert.equal(authErrorMessage(withCode('auth/too-many-requests')), 'محاولات كثيرة، انتظر قليلاً ثم حاول مجدداً.');
  assert.equal(authErrorMessage(withCode('auth/network-request-failed')), 'تعذّر الاتصال بالإنترنت.');
  assert.equal(authErrorMessage(new Error('x')), 'تعذّر تسجيل الدخول. حاول مجدداً.');
});

test('خطأ غير معروف يقبل رسالة بديلة، كرسالة إرسال رابط كلمة المرور', () => {
  assert.equal(authErrorMessage(new Error('x'), 'تعذّر إرسال الرابط.'), 'تعذّر إرسال الرابط.');
  assert.equal(authErrorMessage(withCode('auth/invalid-email'), 'تعذّر إرسال الرابط.'), 'البريد الإلكتروني غير صحيح.');
});

test('أخطاء البيانات: لا يظهر النص الإنجليزي الخام للمستخدم', () => {
  assert.equal(
    dataErrorMessage(withCode('permission-denied')),
    'لا توجد صلاحية. تأكد من تسجيل الدخول ومن نشر قواعد Firestore.',
  );
  const offline = 'تعذّر الاتصال بالإنترنت. تحقق من الشبكة وحاول مجدداً.';
  assert.equal(dataErrorMessage(withCode('unavailable')), offline);
  assert.equal(dataErrorMessage(withCode('network-request-failed')), offline);
  assert.equal(dataErrorMessage(withCode('internal')), 'حدث خطأ أثناء الاتصال بقاعدة البيانات.');
  assert.equal(dataErrorMessage('نص'), 'حدث خطأ أثناء الاتصال بقاعدة البيانات.');
});

test('الحساب: حرف الصورة الرمزية والاسم من البريد', () => {
  assert.equal(accountInitial('nazem@example.com'), 'N');
  assert.equal(accountName('nazem@example.com'), 'nazem');
  assert.equal(accountName('  sara@example.com '), 'sara');
});

test('الحساب بلا بريد يعرض قيماً احتياطية', () => {
  for (const email of [null, undefined, '', '   ']) {
    assert.equal(accountInitial(email), '؟');
    assert.equal(accountName(email), 'حسابي');
  }
});

test('لهجة التعرف على الصوت: السورية، ثم السعودية، ثم أي عربية، ثم لا شيء', () => {
  assert.deepEqual([...SPEECH_LANGS], ['ar-SY', 'ar-SA', 'ar']);
  assert.equal(nextSpeechLang('ar-SY'), 'ar-SA');
  assert.equal(nextSpeechLang('ar-SA'), 'ar');
  assert.equal(nextSpeechLang('ar'), null);
});

test('أخطاء الصوت: لغة غير مدعومة لها رسالتها، والمجهول رسالة عامة', () => {
  assert.equal(speechErrorMessage('language-not-supported'), 'اللغة العربية غير متاحة في خدمة التعرف على هذا الجهاز.');
  assert.equal(speechErrorMessage('audio-capture'), 'لم يتم العثور على ميكروفون.');
  assert.equal(speechErrorMessage('???'), 'حدث خطأ في التسجيل الصوتي');
});
