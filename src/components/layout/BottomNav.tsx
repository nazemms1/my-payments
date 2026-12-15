import { NavLink } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { cx } from '../../lib/cx';
import { useSheets } from '../../features/sheets/SheetsProvider';
import { NAV_ITEMS } from './navItems';

/** الشريط السفلي للجوال، وزر الإضافة في منتصفه */
export function BottomNav() {
  const { openTransaction } = useSheets();
  const [first, ...rest] = NAV_ITEMS;
  const left = [first, rest[0]];
  const right = rest.slice(1);

  const link = (item: (typeof NAV_ITEMS)[number]) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cx(
          'flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[11px] font-medium transition-colors',
          isActive ? 'text-brand-300' : 'text-muted hover:text-ink-2',
        )
      }
    >
      <item.icon size={20} aria-hidden="true" />
      <span>{item.label}</span>
    </NavLink>
  );

  return (
    <nav aria-label="التنقل الرئيسي" className="fixed inset-x-0 bottom-0 z-40 lg:hidden">
      <div className="glass mx-3 mb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center gap-1 rounded-3xl px-2 py-2 backdrop-blur-xl">
        {left.map(link)}
        <div className="flex flex-1 justify-center">
          <button
            type="button"
            aria-label="إضافة عملية"
            onClick={() => openTransaction()}
            className="-mt-8 grid size-14 place-items-center rounded-full bg-brand-300 text-brand-950 shadow-[0_12px_28px_-10px_rgba(52,211,153,0.9)] ring-4 ring-brand-950 transition-transform active:scale-95"
          >
            <Plus size={26} strokeWidth={2.4} />
          </button>
        </div>
        {right.map(link)}
      </div>
    </nav>
  );
}
