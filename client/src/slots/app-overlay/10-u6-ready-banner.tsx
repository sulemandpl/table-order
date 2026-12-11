// U6 ready banner (US7.1; BR14.1 to BR14.5, BR16.2) in U5's app-overlay mount point (C15), on every diner tab.
// It hears order.status_changed to COMPLETED for this table through the shell's live stream and shows
// "Order #<n> is ready" under the header for 8 seconds or until dismissed, newest on top, never over the bottom
// tab bar. A new banner vibrates the phone once for 200 ms where it can; no sound plays. The page remembers every
// number it announced, so a catch-up that repeats the event shows nothing new; a reload starts with none.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { BannerStack, READY_SUBTEXT, completedOrderNumber } from '../../banners/bannerStack.ts';
import { useShellEvents } from '../../shell/ShellContext.tsx';
import '../../specials/diner-extras.css';

/** BR14.3: one short buzz where the browser can; a phone without vibration shows the banner only. */
function buzz(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(200);
  } catch (error) {
    console.warn('The phone could not vibrate:', error);
  }
}

/** BR14.2: the stack sits just under the diner header, whatever its height on this tab. */
function useHeaderBottom(shown: number): number {
  const [bottom, setBottom] = useState(0);
  // measured again whenever the banners change, so a header that grew since (fonts, the live chip) is followed
  useLayoutEffect(() => {
    const header = document.querySelector<HTMLElement>('[data-testid="diner-header"]');
    if (header) setBottom(Math.max(0, Math.round(header.getBoundingClientRect().bottom)));
  }, [shown]);
  useEffect(() => {
    const header = document.querySelector<HTMLElement>('[data-testid="diner-header"]');
    if (!header) return undefined;
    const measure = () => setBottom(Math.max(0, Math.round(header.getBoundingClientRect().bottom)));
    measure();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(header);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure);
    };
  }, []);
  return bottom;
}

export default function ReadyBanners({ tableId = 0 }: { tableId?: number; visitId?: string | null }) {
  const stack = useRef<BannerStack | null>(null);
  stack.current ??= new BannerStack();
  const banners = useSyncExternalStore(
    (listener) => stack.current!.subscribe(listener),
    () => stack.current!.list(),
  );
  const top = useHeaderBottom(banners.length);
  const stackRef = useRef<HTMLDivElement>(null);

  // As in the approved mockup, the banners push the tab's content down rather than cover it: the diner shell's
  // main area is padded by the stack's height while banners show (diner-extras.css, --u6-banner-space).
  useLayoutEffect(() => {
    const app = document.querySelector<HTMLElement>('.d-app');
    if (!app) return undefined;
    const height = stackRef.current?.offsetHeight ?? 0;
    if (height > 0) app.style.setProperty('--u6-banner-space', `${height}px`);
    else app.style.removeProperty('--u6-banner-space');
    return () => {
      app.style.removeProperty('--u6-banner-space');
    };
  }, [banners.length]);

  useShellEvents((message) => {
    if (!('sequence' in message)) return;
    const number = completedOrderNumber(message, tableId);
    if (number !== null && stack.current!.push(number, Date.now())) buzz();
  });

  // BR14.2: each banner goes 8 seconds after it showed.
  const nextExpiry = banners.length === 0 ? null : Math.min(...banners.map((banner) => banner.hidesAt));
  useEffect(() => {
    if (nextExpiry === null) return undefined;
    const timer = setTimeout(() => stack.current!.expire(Date.now()), Math.max(0, nextExpiry - Date.now()) + 10);
    return () => clearTimeout(timer);
  }, [nextExpiry]);

  if (banners.length === 0) return null;
  return (
    <div ref={stackRef} className="u6-ready-stack" style={{ top }} data-testid="ready-banners">
      {banners.map((banner) => (
        <div key={banner.orderNumber} className="ready-banner" role="status" aria-live="polite" data-testid={`ready-banner-${banner.orderNumber}`}>
          <span className="ico" aria-hidden="true">
            ✅
          </span>
          <div>
            <strong>{banner.text}</strong>
            <span className="sub">{READY_SUBTEXT}</span>
          </div>
          <button
            className="x"
            type="button"
            aria-label="Dismiss"
            data-testid={`ready-dismiss-${banner.orderNumber}`}
            onClick={() => stack.current!.dismiss(banner.orderNumber)}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
