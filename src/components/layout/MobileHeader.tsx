import { Link, useLocation } from 'react-router-dom';
import { Settings, Wallet } from 'lucide-react';

/** الشريط العلوي للجوال: اسم التطبيق وزر الإعدادات، ثابت أعلى الشاشة كما في التطبيقات الأصلية */
export function MobileHeader() {
  const { pathname } = useLocation();
  const onSettings = pathname.startsWith('/settings');

  return (
    <header className="app-chrome shrink-0 border-b border-white/10 bg-brand-950/95 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
      <div className="flex h-14 items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-xl bg-brand-300 text-brand-950" aria-hidden="true">
            <Wallet size={16} />
          </span>
          <span className="truncate font-bold">مصاريفي</span>
        </div>
        {onSettings ? null : (
          <Link to="/settings" className="icon-btn" aria-label="الإعدادات" title="الإعدادات">
            <Settings size={18} />
          </Link>
        )}
      </div>
    </header>
  );
}
