import { Suspense, useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useFinance } from '../../finance/FinanceProvider';
import { PageSkeleton } from '../ui';
import { BottomNav } from './BottomNav';
import { MobileHeader } from './MobileHeader';
import { SideNav } from './SideNav';

/**
 * الهيكل العام بارتفاع الشاشة: على الجوال شريط علوي ثابت وشريط سفلي عائم، والمحتوى يتمرر بينهما.
 * على الحاسوب قائمة جانبية ثابتة، والمحتوى يتمرر في العمود الأوسع.
 */
export function AppShell() {
  const { loading, error } = useFinance();
  const { pathname } = useLocation();
  const scroller = useRef<HTMLElement>(null);

  // كل صفحة تبدأ من أعلاها، لأن التمرير يحدث داخل المنطقة وحدها لا في الصفحة كلها
  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [pathname]);

  return (
    <div className="flex h-dvh overflow-hidden">
      <SideNav />
      <div className="relative flex min-w-0 flex-1 flex-col">
        <MobileHeader />
        <main ref={scroller} className="app-scroll min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1400px] px-4 pb-[calc(7.75rem+env(safe-area-inset-bottom))] pt-1.5 sm:px-6 lg:px-8 lg:pb-12 lg:pt-8 2xl:px-10">
            {error ? (
              <div role="alert" className="mb-3.5 rounded-2xl border border-over/40 bg-[#4c0519]/50 px-3.5 py-3 text-[0.84rem] text-rose-200">
                {error}
              </div>
            ) : null}
            {loading ? (
              <PageSkeleton />
            ) : (
              <div key={pathname} className="anim-rise">
                <Suspense fallback={<PageSkeleton />}>
                  <Outlet />
                </Suspense>
              </div>
            )}
          </div>
        </main>
        <BottomNav />
      </div>
    </div>
  );
}
