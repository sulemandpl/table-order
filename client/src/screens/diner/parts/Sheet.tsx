// The diner bottom sheet (design system "sheet"; BR5.4): a modal dialog that keeps focus inside while open, closes
// on Escape, on the ✕ and on the scrim, and gives focus back to what opened it. Motion stops under reduced motion
// (the design system's media query).
import { useEffect, useRef, type ReactNode } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The element focus moves to from `current` with Tab (or Shift+Tab), wrapping inside the sheet. */
export function nextFocus(elements: HTMLElement[], current: Element | null, backwards: boolean): HTMLElement | null {
  if (elements.length === 0) return null;
  const index = current ? elements.indexOf(current as HTMLElement) : -1;
  if (backwards) return index <= 0 ? elements[elements.length - 1] : elements[index - 1];
  return index === -1 || index === elements.length - 1 ? elements[0] : elements[index + 1];
}

export function Sheet({
  labelledBy,
  testId,
  onClose,
  head,
  children,
  foot,
  footClassName,
}: {
  labelledBy: string;
  testId: string;
  onClose: () => void;
  head: ReactNode;
  children: ReactNode;
  foot?: ReactNode;
  footClassName?: string;
}) {
  const sheet = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = sheet.current;
    const first = root?.querySelector<HTMLElement>('[data-autofocus]') ?? root?.querySelector<HTMLElement>(FOCUSABLE);
    first?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (!root) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        close.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const elements = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const active = document.activeElement as HTMLElement | null;
      const index = active ? elements.indexOf(active) : -1;
      const atEdge = index === -1 || (event.shiftKey ? index === 0 : index === elements.length - 1);
      // Only the edges are handled here; inside the sheet the browser's own Tab order applies.
      const target = atEdge ? nextFocus(elements, index === -1 ? null : active, event.shiftKey) : null;
      if (target) {
        event.preventDefault();
        target.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (opener && document.contains(opener)) opener.focus();
    };
  }, []);

  // Rendered in place: inside the diner app, so the design system applies; position: fixed lifts it over the page.
  return (
    <div className="d-sheet-layer">
      <div className="sheet-scrim" onClick={() => close.current()} data-testid={`${testId}-scrim`} />
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={labelledBy} data-testid={testId} ref={sheet}>
        <div className="grab" aria-hidden="true" />
        <div className="sheet-head">
          {head}
          <button className="close-x" type="button" aria-label="Close" data-testid={`${testId}-close`} onClick={() => close.current()}>
            ✕
          </button>
        </div>
        <div className="sheet-body">{children}</div>
        {foot && <div className={`sheet-foot${footClassName ? ` ${footClassName}` : ''}`}>{foot}</div>}
      </div>
    </div>
  );
}
