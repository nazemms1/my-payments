import { Outlet } from 'react-router-dom';
import { useFinance } from '../../finance/FinanceProvider';
import { BottomNav } from './BottomNav';
import { SideNav } from './SideNav';

/** الهيكل العام: قائمة جانبية على الحاسوب، وشريط سفلي على الجوال، والمحتوى في الوسط */
export function AppShell() {
  const { loading, error } = useFinance();

  return (
    <div className="min-h-dvh">
      <SideNav />
      <div className="lg:ms-[264px]">
        <main className="mx-auto w-full max-w-[1400px] px-4 pb-32 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6 lg:px-8 lg:pb-12 lg:pt-8 2xl:px-10">
          {error ? (
            <div role="alert" className="mb-5 rounded-2xl border border-over/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-100">
              {error}
            </div>
          ) : null}
          {loading ? <LoadingBlock /> : <Outlet />}
        </main>
      </div>
      <BottomNav />
    </div>
  );
}

function LoadingBlock() {
  return (
    <div className="grid gap-4" aria-busy="true" aria-label="جارٍ تحميل البيانات">
      <div className="glass-hero h-40 animate-pulse rounded-3xl" />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="glass h-40 animate-pulse" />
        <div className="glass h-40 animate-pulse" />
      </div>
    </div>
  );
}
