// U5 test fixtures: orders with options placed through Ordering's service (never written to the database
// directly), stored events, and a fake stream sink.
import type { Order, ServerContext } from '../../server/context.ts';
import { placeOrder } from '../../server/components/ordering/service.ts';
import { newKey } from '../u1-walking-skeleton/fixtures.ts';

export { appErrorOf, newKey, parseSse, useFreshApp } from '../u1-walking-skeleton/fixtures.ts';
export type { SseMessage } from '../u1-walking-skeleton/fixtures.ts';

export type V2Line = { itemId: string; quantity: number; choiceIds?: string[] };

export function placementV2(lines: V2Line[], overrides: Record<string, unknown> = {}) {
  return { visitId: null, idempotencyKey: newKey(), lines, ...overrides };
}

export function placeV2(ctx: ServerContext, tableId: number, lines: V2Line[], visitId: string | null = null): Order {
  return ctx.withWriteTransaction((tx) => placeOrder(ctx, tx, tableId, placementV2(lines, { visitId })).order);
}

/** The live events stored so far, oldest first, with their staff-only flag. */
export function storedEvents(ctx: ServerContext): Array<{ type: string; tableId: number | null; data: Record<string, unknown>; staffOnly: boolean }> {
  return ctx.withReadTransaction((tx) =>
    tx
      .all<{ type: string; table_id: number | null; payload: string; staff_only: number }>(
        'SELECT type, table_id, payload, staff_only FROM events ORDER BY sequence',
      )
      .map((row) => ({
        type: row.type,
        tableId: row.table_id,
        data: JSON.parse(row.payload) as Record<string, unknown>,
        staffOnly: row.staff_only === 1,
      })),
  );
}

export function eventTypes(ctx: ServerContext): string[] {
  return storedEvents(ctx).map((event) => event.type);
}

/** A stream sink that keeps what it was sent. */
export function fakeSink() {
  const chunks: string[] = [];
  let ended = false;
  return {
    sink: {
      write: (chunk: string) => {
        chunks.push(chunk);
      },
      end: () => {
        ended = true;
      },
    },
    get text() {
      return chunks.join('');
    },
    get ended() {
      return ended;
    },
    /** The event names sent, control events included, comments dropped. */
    get events() {
      return chunks.flatMap((chunk) => [...chunk.matchAll(/^event: (.+)$/gm)].map((match) => match[1]));
    },
  };
}
