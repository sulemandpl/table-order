// Plain data for the Kitchen board logic tests (U3).
import type { LiveEnvelope } from '../../client/src/live/liveClient.ts';
import type { BoardDto, Order, OrderStatus } from '../../client/src/screens/staff/board/boardState.ts';

export function order(number: number, tableId: number, status: OrderStatus, subtotalCents = 1000, extra: Partial<Order> = {}): Order {
  return {
    number,
    tableId,
    visitId: `v-${tableId}`,
    status,
    isNew: status === 'PENDING',
    placedAt: '2026-12-05T12:00:00.000Z',
    statusChangedAt: '2026-12-05T12:00:00.000Z',
    subtotalCents,
    lines: [{ itemId: 'iced-coffee', itemName: 'Iced Coffee', unitPriceCents: subtotalCents, quantity: 1, lineTotalCents: subtotalCents }],
    ...extra,
  };
}

/** Ten tables, given out of order to prove the board sorts them; orders oldest first as the server sends them. */
export function boardDto(ordersByTable: Record<number, Order[]> = {}): BoardDto {
  const ids = [3, 1, 2, 4, 5, 6, 7, 8, 9, 10];
  return {
    tables: ids.map((tableId) => {
      const orders = ordersByTable[tableId] ?? [];
      return { tableId, label: `Table ${tableId}`, visitId: orders.length ? `v-${tableId}` : null, orders };
    }),
  };
}

let sequence = 100;
export function envelope(type: string, tableId: number | null, data: Record<string, unknown>): LiveEnvelope {
  sequence += 1;
  return { sequence, streamId: 's-1', type, tableId, at: '2026-12-05T12:01:00.000Z', data };
}
