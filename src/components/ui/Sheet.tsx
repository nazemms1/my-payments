import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cx } from '../../lib/cx';
import { IconButton } from './Button';

interface SheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** عرض أوسع للنماذج الكبيرة مثل تسجيل الصوت */
  wide?: boolean;
}

/**
 * نافذة منبثقة: من الأسفل على الجوال، وفي المنتصف على الحاسوب.
 * تُغلق بزر الإغلاق أو بالضغط خارجها أو بمفتاح Escape، وتمنع تمرير الصفحة خلفها.
 */
export function Sheet({ open, title, onClose, children, footer, wide = false }: SheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    document.body.classList.add('overflow-hidden');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('overflow-hidden');
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center lg:items-center lg:p-6">
      <div className="anim-fade absolute inset-0 bg-black/55 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cx(
          'anim-sheet glass relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-b-none bg-brand-950/95 pb-[env(safe-area-inset-bottom)]',
          wide ? 'lg:max-w-3xl' : 'lg:max-w-xl',
          'lg:max-h-[88dvh] lg:rounded-3xl lg:pb-0',
        )}
      >
        <div className="mx-auto mt-2 h-1.5 w-12 rounded-full bg-white/20 lg:hidden" aria-hidden="true" />
        <header className="flex items-center justify-between gap-3 px-5 pb-3 pt-3">
          <h2 className="text-lg font-bold">{title}</h2>
          <IconButton label="إغلاق" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">{children}</div>
        {footer ? <footer className="border-t border-white/10 bg-black/15 px-5 py-4">{footer}</footer> : null}
      </section>
    </div>,
    document.body,
  );
}
