// U6 ready banner (US7.1; BR14.1, BR14.2, BR14.4): the phone's stack of "Order #<n> is ready" banners, newest on
// top. Framework-free, with the clock passed in, so tests control time. React reads it through subscribe().

export const BANNER_MS = 8000;
export const READY_SUBTEXT = "It's on its way to your table.";

/** entities: ReadyBanner */
export interface ReadyBanner {
  orderNumber: number;
  text: string;
  shownAt: number;
  hidesAt: number;
}

export function readyText(orderNumber: number): string {
  return `Order #${orderNumber} is ready`;
}

export class BannerStack {
  private banners: ReadyBanner[] = [];
  /** Every number announced while the page is open (shown, dismissed or expired): BR14.1. */
  private readonly announced = new Set<number>();
  private readonly listeners = new Set<() => void>();

  /** Newest first. The same array until the stack changes, as useSyncExternalStore needs. */
  list(): ReadyBanner[] {
    return this.banners;
  }

  /**
   * BR14.1: a banner for the order on top of the stack; a number already announced on this page adds nothing,
   * so a catch-up that repeats the event never raises a second banner. Answers whether a banner was added.
   */
  push(orderNumber: number, now: number): boolean {
    if (!Number.isInteger(orderNumber) || orderNumber < 1 || this.announced.has(orderNumber)) return false;
    this.announced.add(orderNumber);
    this.banners = [{ orderNumber, text: readyText(orderNumber), shownAt: now, hidesAt: now + BANNER_MS }, ...this.banners];
    this.emit();
    return true;
  }

  /** BR14.2: banners whose 8 seconds have passed go; the others stay. Answers whether any went. */
  expire(now: number): boolean {
    const kept = this.banners.filter((banner) => banner.hidesAt > now);
    if (kept.length === this.banners.length) return false;
    this.banners = kept;
    this.emit();
    return true;
  }

  /** BR14.2: Dismiss removes that banner only. */
  dismiss(orderNumber: number): boolean {
    const kept = this.banners.filter((banner) => banner.orderNumber !== orderNumber);
    if (kept.length === this.banners.length) return false;
    this.banners = kept;
    this.emit();
    return true;
  }

  /** When the next banner hides, or null with none showing. */
  nextExpiry(): number | null {
    return this.banners.length === 0 ? null : Math.min(...this.banners.map((banner) => banner.hidesAt));
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch (error) {
        console.error('A ready-banner listener failed:', error);
      }
    });
  }
}

/** BR14.1: the order number of an order.status_changed to COMPLETED for this table, or null. */
export function completedOrderNumber(
  message: { type: string; tableId?: number | null; data?: Record<string, unknown> },
  tableId: number,
): number | null {
  if (message.type !== 'order.status_changed' || message.tableId !== tableId) return null;
  const { to, number } = message.data ?? {};
  return to === 'COMPLETED' && typeof number === 'number' && Number.isInteger(number) ? number : null;
}
