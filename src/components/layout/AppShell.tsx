import { useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useFinance } from '../../finance/FinanceProvider';
import { BottomNav } from './BottomNav';
import { MobileHeader } from './MobileHeader';
import { SideNav } from './SideNav';

/**
 * الهيكل العام بارتفاع الشاشة: على الجوال شريط علوي وشريط سفلي ثابتان، والمحتوى يتمرر وحده بينهما.
 * على الحاسوب قائمة جانبية ثابتة، والمحتوى يتمرر في العمود الأوسع.
 */
export function AppShell() {
  const { loading, error } = useFinance();
  const { pathname } = useLocation();
  const scroller = useRef<HTMLElement>(null);

  // كل شاشة تبدأ من أعلاها، لأن التمرير يحدث داخل المنطقة وحدها لا في الصفحة كلها
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden">
      <SideNav />
      <div className="flex min-h-0 flex-1 flex-col lg:ms-[264px]">
        <MobileHeader />
        <main ref={scroller} className="app-scroll min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1400px] px-4 pb-8 pt-5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8 2xl:px-10">
            {error ? (
              <div role="alert" className="mb-5 rounded-2xl border border-over/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-100">
                {error}
              </div>
            ) : null}
            {loading ? <LoadingBlock /> : <Outlet />}
          </div>
        </main>
        <BottomNav />
      </div>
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
