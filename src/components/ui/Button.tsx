import type { ButtonHTMLAttributes } from 'react';
import { LoaderCircle } from 'lucide-react';
import { cx } from '../../lib/cx';

export type ButtonVariant = 'primary' | 'ghost' | 'danger';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: 'md' | 'sm';
  block?: boolean;
  /** يعرض مؤشر انتظار قبل النص ويمنع الضغط */
  loading?: boolean;
}

export function Button({
  variant = 'primary',
  size = 'md',
  block = false,
  loading = false,
  type = 'button',
  disabled,
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cx('btn', `btn-${variant}`, size === 'sm' && 'btn-sm', block && 'w-full', className)}
      {...rest}
    >
      {loading ? <LoaderCircle size={size === 'sm' ? 14 : 18} className="animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

/** زر أيقونة دائري بوصف للقارئات الصوتية */
export function IconButton({ label, className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return <button type="button" aria-label={label} title={label} className={cx('icon-btn', className)} {...rest} />;
}
