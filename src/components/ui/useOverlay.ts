import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)';

/** النوافذ المفتوحة من الأقدم إلى الأحدث. الأحدث وحدها تستجيب للوحة المفاتيح، فلا يغلق Escape نافذتين معاً */
const stack: object[] = [];

/**
 * سلوك النافذة المنبثقة: تأخذ التركيز عند فتحها وتعيده إلى الزر الذي فتحها عند إغلاقها،
 * ويدور Tab داخلها، ويغلقها Escape.
 */
export function useOverlay<T extends HTMLElement>(onClose: () => void): RefObject<T | null> {
  const ref = useRef<T>(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const token = {};
    const opener = document.activeElement;
    stack.push(token);
    ref.current?.focus({ preventScroll: true });

    const onKey = (event: KeyboardEvent) => {
      if (stack.at(-1) !== token) return;
      if (event.key === 'Escape') close.current();
      if (event.key === 'Tab' && ref.current) keepFocusInside(event, ref.current);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      stack.splice(stack.indexOf(token), 1);
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, []);

  return ref;
}

function keepFocusInside(event: KeyboardEvent, container: HTMLElement): void {
  const items = [...container.querySelectorAll<HTMLElement>(FOCUSABLE)];
  const first = items[0];
  const last = items.at(-1);
  if (!first || !last) return;
  const active = document.activeElement;
  const outside = !container.contains(active) || active === container;
  if (event.shiftKey && (outside || active === first)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && (outside || active === last)) {
    event.preventDefault();
    first.focus();
  }
}
