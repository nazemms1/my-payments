import { useState, type FormEvent } from 'react';
import { ChartColumn, CircleAlert, Eye, EyeOff, Handshake, LockKeyhole, Mail, MailCheck, ReceiptText, type LucideIcon } from 'lucide-react';
import { useAuth } from '../../auth/AuthProvider';
import { BrandMark, Button, Field } from '../../components/ui';
import { cx } from '../../lib/cx';
import { authErrorMessage } from '../../lib/errors';

interface Message {
  tone: 'error' | 'info';
  text: string;
}

const FEATURES: ReadonlyArray<{ icon: LucideIcon; label: string; tint: string }> = [
  { icon: ReceiptText, label: 'تسجيل العمليات', tint: 'bg-brand-300/14 text-brand-300' },
  { icon: Handshake, label: 'ديون وسداد', tint: 'bg-lent/14 text-lent' },
  { icon: ChartColumn, label: 'إحصاءات وتنبيهات', tint: 'bg-savings/14 text-savings' },
];

/** تسجيل الدخول بالبريد وكلمة المرور. لا توجد شاشة إنشاء حساب: الحسابات تُنشأ من لوحة Firebase */
export function LoginPage() {
  const { signIn, resetPassword } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setMessage({ tone: 'error', text: 'أدخل البريد الإلكتروني وكلمة المرور' });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setMessage({ tone: 'error', text: authErrorMessage(err) });
      setBusy(false);
    }
  }

  async function handleForgotPassword() {
    const address = email.trim();
    if (!address) {
      setMessage({ tone: 'error', text: 'اكتب بريدك الإلكتروني أولاً، ثم اضغط «نسيت كلمة المرور».' });
      return;
    }
    setSending(true);
    setMessage(null);
    try {
      await resetPassword(address);
      setMessage({ tone: 'info', text: `أرسلنا رابط إعادة تعيين كلمة المرور إلى ${address}. تفقّد بريدك.` });
    } catch (err) {
      setMessage({ tone: 'error', text: authErrorMessage(err, 'تعذّر إرسال الرابط. تحقق من الاتصال وحاول مجدداً.') });
    } finally {
      setSending(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center px-[22px] pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1.5rem+env(safe-area-inset-top))]">
      <div className="w-full max-w-[440px]">
        <header className="anim-rise grid justify-items-center text-center">
          <BrandMark className="size-[92px] rounded-[30px]" />
          <h1 className="mt-5 text-4xl font-bold leading-tight">مصاريفي</h1>
          <p className="mt-1.5 text-muted">تتبّع دخلك ومصاريفك وديونك في مكان واحد</p>
        </header>

        <section className="card mt-7 rounded-[30px] border-line px-[22px] pb-[22px] pt-6 shadow-[0_14px_30px_rgb(0_0_0/0.4)]">
          <h2 className="text-[1.44rem] font-bold">أهلاً بعودتك</h2>
          <p className="text-[0.875rem] text-muted">سجّل دخولك لمتابعة أموالك ومصاريفك</p>

          <form className="mt-6 grid gap-[18px]" onSubmit={handleSubmit} noValidate>
            <Field label="البريد الإلكتروني" htmlFor="login-email">
              {/* الحقلان من اليسار إلى اليمين، فالأيقونة على اليمين عند نهاية النص */}
              <div className="relative">
                <Mail size={21} className="pointer-events-none absolute inset-y-0 right-3.5 my-auto text-muted" aria-hidden="true" />
                <input
                  id="login-email"
                  type="email"
                  dir="ltr"
                  autoComplete="username"
                  placeholder="name@example.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="field-input pr-11"
                />
              </div>
            </Field>

            <Field label="كلمة المرور" htmlFor="login-password">
              <div className="relative">
                <LockKeyhole size={21} className="pointer-events-none absolute inset-y-0 right-3.5 my-auto text-muted" aria-hidden="true" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="current-password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="field-input pl-12 pr-11"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  title={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 left-1 my-auto grid size-10 place-items-center rounded-xl text-muted hover:text-ink"
                >
                  {showPassword ? <EyeOff size={21} aria-hidden="true" /> : <Eye size={21} aria-hidden="true" />}
                </button>
              </div>
            </Field>

            <button
              type="button"
              onClick={() => void handleForgotPassword()}
              disabled={busy || sending}
              className="-my-2 justify-self-start rounded-lg px-0.5 py-2 font-semibold text-brand-300 hover:text-brand-200 disabled:opacity-50"
            >
              {sending ? 'جارٍ إرسال الرابط…' : 'نسيت كلمة المرور؟'}
            </button>

            {message ? <Banner {...message} /> : null}

            <Button type="submit" block loading={busy} disabled={sending}>
              {busy ? 'جارٍ الدخول…' : 'تسجيل الدخول'}
            </Button>
          </form>
        </section>

        <ul className="anim-rise mt-6 grid grid-cols-3 gap-2">
          {FEATURES.map((feature) => (
            <li key={feature.label} className="grid justify-items-center gap-2 text-center text-[0.78rem] text-ink-2">
              <span className={cx('grid size-12 place-items-center rounded-2xl', feature.tint)}>
                <feature.icon size={24} aria-hidden="true" />
              </span>
              {feature.label}
            </li>
          ))}
        </ul>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-center text-xs text-subtle">
          <LockKeyhole size={14} className="shrink-0" aria-hidden="true" />
          اتصال آمن، وبياناتك محفوظة في حسابك على Firebase
        </p>
      </div>
    </main>
  );
}

function Banner({ tone, text }: Message) {
  const Icon = tone === 'error' ? CircleAlert : MailCheck;
  return (
    <p
      role={tone === 'error' ? 'alert' : 'status'}
      className={cx(
        'flex items-center gap-2.5 rounded-[14px] border px-3 py-2.5 text-[0.84rem]',
        tone === 'error' ? 'border-over/35 bg-over/13' : 'border-brand-400/35 bg-brand-400/13',
      )}
    >
      <Icon size={20} className={cx('shrink-0', tone === 'error' ? 'text-rose-300' : 'text-brand-400')} aria-hidden="true" />
      <span className="min-w-0 break-words">{text}</span>
    </p>
  );
}
