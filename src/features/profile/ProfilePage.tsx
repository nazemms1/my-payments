import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, LogOut, ShieldCheck, SlidersHorizontal, type LucideIcon } from 'lucide-react';
import { useAuth } from '../../auth/AuthProvider';
import { PageHeader } from '../../components/layout/PageHeader';
import { accountInitial, accountName } from '../../lib/account';
import { cx } from '../../lib/cx';
import { MoneyOverview } from '../money/MoneyOverview';
import { ReminderCard } from './ReminderCard';
import { SignOutDialog } from './SignOutDialog';

/** «ملفي»: الحساب، والتذكير اليومي، والإعدادات والخروج، ثم «أموالي» كاملة كما في تطبيق الموبايل */
export function ProfilePage() {
  const [leaving, setLeaving] = useState(false);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3.5 lg:grid-cols-2 lg:items-start lg:gap-4">
      <div className="lg:col-span-2">
        <PageHeader title="ملفي" hint="حسابك والتذكير اليومي" back="/" />
      </div>

      <div className="grid min-w-0 gap-3.5 lg:gap-4">
        <AccountCard />
        <nav className="card p-1.5" aria-label="الحساب">
          <Link to="/settings" className={ROW}>
            <RowContent icon={SlidersHorizontal} tone="bg-brand-300/14 text-brand-300" title="الإعدادات" text="الراتب وسعر الصرف وتوزيع النسب" />
          </Link>
          <button type="button" className={ROW} onClick={() => setLeaving(true)}>
            <RowContent icon={LogOut} tone="bg-rose-300/14 text-rose-300" title="تسجيل الخروج" text="الخروج من الحساب على هذا الجهاز" />
          </button>
        </nav>
      </div>

      <ReminderCard />

      {/* على الحاسوب «أموالي» صفحة مستقلة في القائمة الجانبية، فلا تُكرَّر هنا */}
      <section className="mt-2 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3.5 lg:hidden" aria-label="أموالي">
        <div>
          <h2 className="text-2xl font-bold leading-snug">أموالي</h2>
          <p className="text-[0.82rem] leading-relaxed text-muted">ما بيدك الآن، وأين ذهب كل مبلغ، وكل عملة بقيمتها الأصلية</p>
        </div>
        <MoneyOverview />
      </section>

      {leaving ? <SignOutDialog onClose={() => setLeaving(false)} /> : null}
    </div>
  );
}

function AccountCard() {
  const { user } = useAuth();
  return (
    <section className="hero flex items-center gap-4 p-5" aria-label="الحساب">
      <span
        className="grid size-[66px] shrink-0 place-items-center rounded-full border-2 border-white/50 bg-white/20 text-3xl font-bold"
        aria-hidden="true"
      >
        {accountInitial(user?.email)}
      </span>
      <div className="min-w-0 flex-1">
        {/* البريد واسمه يُكتبان من اليسار، ويبقيان ملاصقين للصورة على اليمين */}
        <p className="truncate text-right text-[1.3rem] font-bold leading-snug" dir="ltr">
          {accountName(user?.email)}
        </p>
        <p className="truncate text-right text-[0.84rem] text-white/85" dir="ltr">
          {user?.email}
        </p>
        <p className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full bg-black/25 px-2.5 py-1 text-xs font-semibold">
          <ShieldCheck size={14} className="shrink-0" aria-hidden="true" />
          <span className="truncate">بياناتك مرتبطة بحسابك في Firebase</span>
        </p>
      </div>
    </section>
  );
}

const ROW =
  'group flex w-full items-center gap-3 rounded-2xl px-2.5 text-start transition-colors hover:bg-white/4 active:bg-white/6';

function RowContent({ icon: Icon, tone, title, text }: { icon: LucideIcon; tone: string; title: string; text: string }) {
  return (
    <>
      <span className={cx('grid size-[42px] shrink-0 place-items-center rounded-[13px]', tone)} aria-hidden="true">
        <Icon size={21} />
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-2 border-b border-line-soft py-3 group-last:border-transparent">
        <span className="min-w-0 flex-1">
          <span className="block text-[0.97rem] font-bold leading-snug">{title}</span>
          <span className="block text-[0.78rem] leading-relaxed text-muted">{text}</span>
        </span>
        <ChevronLeft size={20} className="shrink-0 text-muted" aria-hidden="true" />
      </span>
    </>
  );
}
