import { Link } from 'react-router-dom';
import { fullDayLabel } from '../../lib/format';
import { BrandMark } from '../ui';
import { Avatar } from './Avatar';

/** الشريط العلوي للجوال: الشعار والاسم مع تاريخ اليوم، والصورة الرمزية التي تفتح «ملفي» */
export function MobileHeader() {
  return (
    <header className="app-chrome flex shrink-0 items-center gap-3 px-4 pb-2 pt-[calc(0.65rem+env(safe-area-inset-top))] sm:px-6 lg:hidden">
      <BrandMark />
      <div className="min-w-0 flex-1">
        <p className="text-[1.3rem] font-bold leading-tight">مصاريفي</p>
        <p className="truncate text-[0.78rem] text-muted">{fullDayLabel(new Date())}</p>
      </div>
      <Link to="/profile" className="press rounded-full" aria-label="ملفي الشخصي" title="ملفي الشخصي">
        <Avatar />
      </Link>
    </header>
  );
}
