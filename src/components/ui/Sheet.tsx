import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cx } from '../../lib/cx';
import { IconButton } from './Button';
import { useOverlay } from './useOverlay';

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** إجراء بجانب العنوان، مثل «مسح الكل» */
  action?: ReactNode;
  /** عرض أوسع للنماذج الكبيرة مثل تسجيل الصوت */
  wide?: boolean;
}

/**
 * نافذة منبثقة: من الأسفل على الجوال، وفي المنتصف على الحاسوب.
 * تُغلق بزر الإغلاق أو بالضغط خارجها أو بمفتاح Escape، والتذييل ثابت والمحتوى يتمرر وحده.
 */
export function Sheet({ title, onClose, children, footer, action, wide = false }: SheetProps) {
  const ref = useOverlay<HTMLElement>(onClose);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center lg:p-6">
      <div className="anim-fade absolute inset-0 bg-black/60" onClick={onClose} aria-hidden="true" />
      <section
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          'anim-sheet relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[28px] border-t border-line-soft bg-sheet',
          'lg:max-h-[88dvh] lg:rounded-[28px] lg:border',
          wide ? 'lg:max-w-3xl' : 'lg:max-w-xl',
        )}
      >
        <div className="mx-auto mt-2.5 h-[5px] w-11 shrink-0 rounded-full bg-white/24 lg:hidden" aria-hidden="true" />
        <header className="flex shrink-0 items-center gap-2 px-5 pb-2.5 pt-3 lg:pt-5">
          <h2 className="min-w-0 flex-1 text-[1.19rem] font-bold">{title}</h2>
          {action}
          <IconButton label="إغلاق" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </header>
        <div className={cx('app-scroll min-h-0 flex-1 overflow-y-auto px-5 pt-1.5', footer ? 'pb-5' : 'pb-[calc(1.25rem+env(safe-area-inset-bottom))]')}>
          {children}
        </div>
        {footer ? (
          <footer className="shrink-0 border-t border-line-soft px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3.5">{footer}</footer>
        ) : null}
      </section>
    </div>,
    document.body,
  );
}
