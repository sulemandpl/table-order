// U7 new-order highlight (US7.2; BR18.1 to BR18.3): which tickets arrived while the board was open, for how long
// they are outlined, and whether an arrival plays the chime. No baseline is taken from the board's load: an order
// reaches this list only through an order.placed event the board heard itself, so orders already on the board at
// load, or brought back by a reload, are never outlined. Time is passed in, so tests control it.
import type { LiveMessage } from '../live/liveClient.ts';

/** BR18.2: the outline stays 10 seconds. */
export const ARRIVAL_MS = 10_000;
/** BR18.3: several arrivals within the same second play one chime. */
export const BURST_MS = 1_000;

/** The ArrivalHighlight of entities.md. */
export interface ArrivalHighlight {
  orderNumber: number;
  tableId: number;
  until: number;
}

export interface ArrivalResult {
  /** A new highlight was added (the number had not been heard before). */
  added: boolean;
  /** The arrival should chime (not within the burst of the last one); muting is decided by the chime setting. */
  chime: boolean;
}

const NOTHING: ArrivalResult = { added: false, chime: false };

function asInteger(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
}

export class Arrivals {
  private readonly seen = new Set<number>();
  private readonly highlights = new Map<number, ArrivalHighlight>();
  private lastChimeAt: number | null = null;

  /** BR18.1: an order heard as placed while the board is open. A number heard before is ignored. */
  noteArrival(orderNumber: number, tableId: number, now: number): ArrivalResult {
    if (this.seen.has(orderNumber)) return NOTHING;
    this.seen.add(orderNumber);
    this.highlights.set(orderNumber, { orderNumber, tableId, until: now + ARRIVAL_MS });
    const chime = this.lastChimeAt === null || now - this.lastChimeAt >= BURST_MS;
    if (chime) this.lastChimeAt = now;
    return { added: true, chime };
  }

  /**
   * BR18.1: reads one live message. Only order.placed counts; a stream.reload (the server could not catch up) adds
   * nothing, so the orders of the reloaded board count as already there. Catch-up events after a reconnect are
   * ordinary order.placed events and count once each.
   */
  fromMessage(message: LiveMessage, now: number): ArrivalResult {
    if (message.type !== 'order.placed' || !('data' in message)) return NOTHING;
    const order = message.data?.order as { number?: unknown; tableId?: unknown } | undefined;
    const number = asInteger(order?.number);
    if (number === null) return NOTHING;
    const tableId = asInteger(message.tableId) ?? asInteger(order?.tableId) ?? 0;
    return this.noteArrival(number, tableId, now);
  }

  /** BR18.2: true while the order's 10 seconds last. */
  isHighlighted(orderNumber: number, now: number): boolean {
    const highlight = this.highlights.get(orderNumber);
    return highlight !== undefined && now < highlight.until;
  }

  /** Drops every highlight whose 10 seconds are over. Answers true when one went. */
  expire(now: number): boolean {
    let changed = false;
    for (const [number, highlight] of this.highlights) {
      if (now >= highlight.until) {
        this.highlights.delete(number);
        changed = true;
      }
    }
    return changed;
  }

  /** When the next highlight ends, or null when none shows. */
  nextExpiry(): number | null {
    let next: number | null = null;
    for (const highlight of this.highlights.values()) if (next === null || highlight.until < next) next = highlight.until;
    return next;
  }

  list(): ArrivalHighlight[] {
    return [...this.highlights.values()];
  }
}
