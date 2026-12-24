import { useAuth } from '../../auth/AuthProvider';
import { accountInitial } from '../../lib/account';
import { cx } from '../../lib/cx';

/** الصورة الرمزية للحساب: أول حرف من بريده */
export function Avatar({ className }: { className?: string }) {
  const { user } = useAuth();
  return (
    <span
      className={cx(
        'grid shrink-0 place-items-center rounded-full border-[1.6px] border-brand-300/55 bg-raised font-bold text-brand-200',
        className ?? 'size-[46px] text-[1.19rem]',
      )}
      aria-hidden="true"
    >
      {accountInitial(user?.email)}
    </span>
  );
}
