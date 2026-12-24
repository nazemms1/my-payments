import type { ReactNode } from 'react';
import { Inbox } from 'lucide-react';

/** حالة فارغة: أيقونة ورسالة، وإجراء اختياري يخرج منها */
export function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-3 py-7 text-center">
      <span className="grid size-13 place-items-center rounded-[18px] bg-raised text-muted" aria-hidden="true">
        <Inbox size={26} strokeWidth={1.75} />
      </span>
      <p className="max-w-sm text-[0.9rem] text-muted">{message}</p>
      {action}
    </div>
  );
}
