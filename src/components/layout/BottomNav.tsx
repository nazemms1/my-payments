import { NavLink } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { cx } from '../../lib/cx';
import { useSheets } from '../../features/sheets/SheetsProvider';
import { NAV_ITEMS } from './navItems';

/**
 * الشريط السفلي للجوال: جزء من الشاشة لا يطفو فوق المحتوى. نصف الروابط قبل زر الإضافة
 * الدائري في المنتصف، ونصفها بعده، ومؤشر الصفحة الحالية دائرة خلف الأيقونة.
 */
export function BottomNav() {
  const { openTransaction } = useSheets();
  const half = Math.ceil(NAV_ITEMS.length / 2);
  const left = NAV_ITEMS.slice(0, half);
  const right = NAV_ITEMS.slice(half);

  const tab = (item: (typeof NAV_ITEMS)[number]) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      className="flex min-w-0 flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-medium"
    >
      {({ isActive }) => (
        <>
          <span
            className={cx(
              'grid h-8 w-14 place-items-center rounded-full transition-colors',
              isActive ? 'bg-brand-300/15 text-brand-200' : 'text-muted',
            )}
          >
            <item.icon size={20} aria-hidden="true" />
          </span>
          <span className={cx('truncate', isActive ? 'text-brand-200' : 'text-muted')}>{item.label}</span>
        </>
      )}
    </NavLink>
  );

  return (
    <nav
      aria-label="التنقل الرئيسي"
      className="app-chrome relative z-40 shrink-0 border-t border-white/10 bg-brand-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden"
    >
      <div className="grid h-16 grid-cols-[1fr_1fr_auto_1fr_1fr] items-center px-2">
        {left.map(tab)}
        <div className="flex justify-center">
          <button
            type="button"
            aria-label="إضافة عملية"
            onClick={() => openTransaction()}
            className="-mt-7 grid size-14 place-items-center rounded-full bg-brand-300 text-brand-950 shadow-[0_12px_28px_-10px_rgba(52,211,153,0.9)] ring-4 ring-brand-950 transition-transform active:scale-95"
          >
            <Plus size={26} strokeWidth={2.4} />
          </button>
        </div>
        {right.map(tab)}
      </div>
    </nav>
  );
}
