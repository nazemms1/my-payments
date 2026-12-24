import { NavLink } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useSheets } from '../../features/sheets/SheetsProvider';
import { useFinance } from '../../finance/FinanceProvider';
import { cx } from '../../lib/cx';
import { NAV_ITEMS, type NavItem } from './navItems';

/** الشريط السفلي للجوال: لوح عائم فوق المحتوى، صفحتان على كل جانب، وزر إضافة مرتفع في المنتصف */
export function BottomNav() {
  const { openTransaction } = useSheets();
  const { loading } = useFinance();

  return (
    <nav
      aria-label="التنقل الرئيسي"
      className="app-chrome pointer-events-none absolute inset-x-0 bottom-0 z-40 bg-linear-to-t from-app from-35% to-transparent px-3.5 pb-[calc(10px+env(safe-area-inset-bottom))] pt-9 lg:hidden"
    >
      <div className="pointer-events-auto mx-auto grid h-[68px] max-w-lg grid-cols-[1fr_1fr_76px_1fr_1fr] items-center rounded-[28px] border border-line bg-surface px-1.5 shadow-[0_10px_24px_rgb(0_0_0/0.4)]">
        {NAV_ITEMS.slice(0, 2).map((item) => (
          <Tab key={item.to} item={item} />
        ))}
        {/* لا إضافة قبل اكتمال التحميل */}
        <button
          type="button"
          aria-label="إضافة عملية"
          title="إضافة عملية"
          disabled={loading}
          onClick={() => openTransaction()}
          className="press mx-auto grid size-16 -translate-y-5 place-items-center rounded-full bg-linear-to-bl from-brand-300 to-brand-500 text-brand-950 shadow-[0_8px_20px_rgb(16_185_129/0.4)] ring-[5px] ring-app disabled:opacity-60"
        >
          <Plus size={32} strokeWidth={2.4} aria-hidden="true" />
        </button>
        {NAV_ITEMS.slice(2).map((item) => (
          <Tab key={item.to} item={item} />
        ))}
      </div>
    </nav>
  );
}

function Tab({ item }: { item: NavItem }) {
  return (
    <NavLink to={item.to} end={item.end} className="press grid min-w-0 justify-items-center gap-0.5 rounded-2xl py-1.5">
      {({ isActive }) => (
        <>
          <span
            className={cx(
              'grid h-[30px] w-[52px] place-items-center rounded-full transition-colors',
              isActive ? 'bg-brand-300/18 text-brand-200' : 'text-subtle',
            )}
          >
            <item.icon size={22} strokeWidth={isActive ? 2.4 : 1.9} aria-hidden="true" />
          </span>
          <span className={cx('max-w-full truncate text-[0.72rem] leading-tight', isActive ? 'font-bold text-brand-200' : 'font-medium text-subtle')}>
            {item.label}
          </span>
        </>
      )}
    </NavLink>
  );
}
