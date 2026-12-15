import { useState, type FormEvent } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import { Button, Field } from '../../components/ui';
import { authErrorMessage } from '../../lib/errors';

/** تسجيل الدخول بالبريد وكلمة المرور. لا توجد شاشة إنشاء حساب: الحسابات تُنشأ من لوحة Firebase */
export function LoginPage() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError('أدخل البريد الإلكتروني وكلمة المرور');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(authErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <section className="glass-hero anim-sheet w-full max-w-md p-7 sm:p-8">
        <div className="flex items-center gap-4">
          <img src="/icons/icon-192.png" alt="" width={56} height={56} className="size-14 rounded-2xl" />
          <div>
            <h1 className="text-2xl font-bold">مصاريفي</h1>
            <p className="text-sm text-white/70">تتبّع دخلك ومصاريفك وديونك في مكان واحد</p>
          </div>
        </div>

        <form className="mt-8 grid gap-5" onSubmit={handleSubmit} noValidate>
          <Field label="البريد الإلكتروني" htmlFor="login-email">
            <input
              id="login-email"
              type="email"
              dir="ltr"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="field-input text-start"
            />
          </Field>
          <Field label="كلمة المرور" htmlFor="login-password">
            <input
              id="login-password"
              type="password"
              dir="ltr"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="field-input text-start"
            />
          </Field>

          {error ? (
            <p role="alert" className="rounded-xl bg-over/15 px-3 py-2 text-sm text-rose-200 ring-1 ring-over/30">
              {error}
            </p>
          ) : null}

          <Button type="submit" block disabled={busy}>
            {busy ? 'جارٍ الدخول…' : 'تسجيل الدخول'}
          </Button>
        </form>
      </section>
    </main>
  );
}
