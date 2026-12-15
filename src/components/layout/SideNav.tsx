import { NavLink } from 'react-router-dom';
import { Plus, Settings, Wallet } from 'lucide-react';
import { cx } from '../../lib/cx';
import { useSheets } from '../../features/sheets/SheetsProvider';
import { useAuth } from '../../auth/AuthProvider';
import { NAV_ITEMS } from './navItems';
import { Button } from '../ui';

/** القائمة الجانبية على الحاسوب (لوحة عرض ثابتة) */
export function SideNav() {
  const { openTransaction } = useSheets();
  const { user } = useAuth();

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    cx(
      'flex items-center gap-3 rounded-2xl px-4 py-2.5 text-sm font-medium transition-colors',
      isActive ? 'bg-brand-300/15 text-brand-200 ring-1 ring-brand-300/25' : 'text-ink-2 hover:bg-white/5',
    );

  return (
    <aside className="fixed inset-y-0 start-0 z-30 hidden w-[264px] flex-col gap-6 border-e border-white/10 bg-brand-950/80 p-5 backdrop-blur-xl lg:flex">
      <div className="flex items-center gap-3 px-2 pt-2">
        <span className="grid size-10 place-items-center rounded-2xl bg-brand-300 text-brand-950">
          <Wallet size={20} aria-hidden="true" />
        </span>
        <div>
          <p className="text-base font-bold">مصاريفي</p>
          <p className="truncate text-xs text-subtle" title={user?.email ?? ''}>
            {user?.email ?? ''}
          </p>
        </div>
      </div>

      <Button block onClick={() => openTransaction()}>
        <Plus size={18} aria-hidden="true" />
        عملية جديدة
      </Button>

      <nav aria-label="التنقل الرئيسي" className="grid gap-1.5">
        {NAV_ITEMS.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
            <item.icon size={18} aria-hidden="true" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto">
        <NavLink to="/settings" className={linkClass}>
          <Settings size={18} aria-hidden="true" />
          الإعدادات
        </NavLink>
      </div>
    </aside>
  );
}
