import type { ReactNode } from 'react';

export function EmptyState({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-3 py-8 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-white/5 text-brand-300">{icon}</span>
      <p className="max-w-sm text-sm text-muted">{children}</p>
    </div>
  );
}
