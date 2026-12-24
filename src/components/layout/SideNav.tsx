import { NavLink } from 'react-router-dom';
import { Plus, SlidersHorizontal, Wallet } from 'lucide-react';
import { useAuth } from '../../auth/AuthProvider';
import { useSheets } from '../../features/sheets/SheetsProvider';
import { useFinance } from '../../finance/FinanceProvider';
import { accountName } from '../../lib/account';
import { cx } from '../../lib/cx';
import { fullDayLabel } from '../../lib/format';
import { BrandMark, Button } from '../ui';
import { Avatar } from './Avatar';
import { NAV_ITEMS, type NavItem } from './navItems';

/** على الحاسوب تتسع القائمة لما يصله الجوال من البطاقة الرئيسية ومن «ملفي» */
const DESKTOP_ITEMS: readonly NavItem[] = [
  ...NAV_ITEMS,
  { to: '/money', label: 'أموالي', icon: Wallet },
  { to: '/settings', label: 'الإعدادات', icon: SlidersHorizontal },
];

/** القائمة الجانبية على الحاسوب */
export function SideNav() {
  const { openTransaction } = useSheets();
  const { loading } = useFinance();
  const { user } = useAuth();

  return (
    <aside className="hidden w-[264px] shrink-0 flex-col gap-6 overflow-y-auto border-e border-line-soft bg-surface/70 p-5 lg:flex">
      <div className="flex items-center gap-3 px-1 pt-1">
        <BrandMark />
        <div className="min-w-0">
          <p className="text-[1.3rem] font-bold leading-tight">مصاريفي</p>
          <p className="truncate text-[0.78rem] text-muted">{fullDayLabel(new Date())}</p>
        </div>
      </div>

      <Button block disabled={loading} onClick={() => openTransaction()}>
        <Plus size={18} aria-hidden="true" />
        عملية جديدة
      </Button>

      <nav aria-label="التنقل الرئيسي" className="grid gap-1">
        {DESKTOP_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cx(
                'flex items-center gap-3 rounded-2xl px-4 py-2.5 transition-colors',
                isActive ? 'bg-brand-300/16 font-bold text-brand-200' : 'font-medium text-ink-2 hover:bg-white/5',
              )
            }
          >
            <item.icon size={20} aria-hidden="true" />
            {item.label}
          </NavLink>
        ))}
      </nav>

      <NavLink
        to="/profile"
        className={({ isActive }) =>
          cx(
            'mt-auto flex items-center gap-3 rounded-2xl border p-2.5 transition-colors',
            isActive ? 'border-brand-300/40 bg-brand-300/12' : 'border-line-soft bg-raised/60 hover:bg-raised',
          )
        }
      >
        <Avatar className="size-10 text-base" />
        <span className="min-w-0">
          <span className="block truncate font-bold" dir="ltr">
            {accountName(user?.email)}
          </span>
          <span className="block text-xs text-muted">ملفي والتذكير اليومي</span>
        </span>
      </NavLink>
    </aside>
  );
}
