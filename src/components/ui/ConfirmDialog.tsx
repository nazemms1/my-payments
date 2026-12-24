import { useId } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';
import { useOverlay } from './useOverlay';

/** سؤال تأكيد قبل إجراء لا رجعة فيه. يظهر فوق أي نافذة مفتوحة، و Escape يعني التراجع */
export function ConfirmDialog({
  title,
  text,
  confirmLabel,
  cancelLabel = 'إلغاء',
  onConfirm,
  onCancel,
}: {
  title: string;
  text: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const id = useId();
  const ref = useOverlay<HTMLDivElement>(onCancel);

  return createPortal(
    <div className="fixed inset-0 z-[55] grid place-items-center p-6">
      <div className="anim-fade absolute inset-0 bg-black/65" onClick={onCancel} aria-hidden="true" />
      <div
        ref={ref}
        tabIndex={-1}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-text`}
        className="anim-pop relative w-full max-w-sm rounded-[22px] border border-line-soft bg-sheet p-5"
      >
        <h2 id={`${id}-title`} className="text-lg font-bold">
          {title}
        </h2>
        <p id={`${id}-text`} className="mt-2 leading-relaxed text-ink-2">
          {text}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="ghost" onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button variant="danger" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
