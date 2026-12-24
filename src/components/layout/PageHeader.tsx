import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

/** عنوان الصفحة. back: صفحة فرعية على الجوال، فيظهر زر رجوع إلى الصفحة التي تُفتح منها */
export function PageHeader({ title, hint, back, action }: { title: string; hint?: string; back?: string; action?: ReactNode }) {
  return (
    <header className="flex items-center gap-3">
      {back ? (
        <Link to={back} className="square-btn lg:hidden" aria-label="رجوع" title="رجوع">
          <ArrowRight size={22} aria-hidden="true" />
        </Link>
      ) : null}
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-bold leading-snug">{title}</h1>
        {hint ? <p className="text-[0.82rem] leading-relaxed text-muted">{hint}</p> : null}
      </div>
      {action}
    </header>
  );
}
