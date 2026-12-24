import { cx } from '../../lib/cx';

/** شعار مصاريفي: محفظة داكنة على بلاطة زمردية، وهو نفسه أيقونة تطبيق الموبايل */
export function BrandMark({ className }: { className?: string }) {
  return (
    <span
      className={cx(
        'grid shrink-0 place-items-center bg-linear-to-bl from-brand-300 to-brand-500 text-brand-950 shadow-[0_5px_14px_rgb(52_211_153/0.3)]',
        className ?? 'size-11 rounded-[15px]',
      )}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" fill="currentColor" className="size-[55%]">
        <path d="M10 16V8c0-1.1.9-2 2-2h9V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-1h-9c-1.1 0-2-.9-2-2z" />
        <path fillRule="evenodd" d="M13 8h8a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-8a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zm3 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z" />
      </svg>
    </span>
  );
}
