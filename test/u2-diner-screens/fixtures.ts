// Test data for U2's screen-logic tests: a small menu in C1's shape and orders in C3's shape.
import type { Menu, MenuItem } from '../../client/src/screens/diner/parts/menuView.ts';
import type { Order, OrderStatus } from '../../client/src/screens/diner/parts/ordersView.ts';

export function item(id: string, categoryId: string, position: number, priceCents: number, extra: Partial<MenuItem> = {}): MenuItem {
  return {
    id,
    categoryId,
    position,
    priceCents,
    name: id.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' '),
    description: `About ${id}.`,
    image: '🍽️',
    soldOut: false,
    ...extra,
  };
}

/** Categories and items deliberately out of order, to prove the screen sorts them. */
export function sampleMenu(): Menu {
  return {
    categories: [
      { id: 'drinks', name: 'Drinks', position: 4, items: [item('iced-coffee', 'drinks', 2, 450), item('fresh-lemonade', 'drinks', 1, 400)] },
      { id: 'starters', name: 'Starters', position: 1, items: [item('tomato-bruschetta', 'starters', 1, 650)] },
      { id: 'mains', name: 'Mains', position: 2, items: [item('margherita-pizza', 'mains', 1, 1200), item('mushroom-risotto', 'mains', 3, 1400, { soldOut: true })] },
      { id: 'desserts', name: 'Desserts', position: 3, items: [item('lemon-cheesecake', 'desserts', 2, 650)] },
    ],
  };
}

export function order(number: number, status: OrderStatus = 'PENDING', extra: Partial<Order> = {}): Order {
  return {
    number,
    tableId: 5,
    visitId: 'visit-1',
    status,
    isNew: status === 'PENDING',
    placedAt: '2026-12-05T10:00:00.000Z',
    statusChangedAt: '2026-12-05T10:00:00.000Z',
    subtotalCents: 900,
    lines: [{ itemId: 'iced-coffee', itemName: 'Iced Coffee', unitPriceCents: 450, quantity: 2, lineTotalCents: 900 }],
    ...extra,
  };
}

/** A live envelope (C4) for table 5. */
export function envelope(type: string, data: Record<string, unknown>, tableId: number | null = 5, sequence = 1) {
  return { sequence, streamId: 's1', type, tableId, at: '2026-12-05T10:05:00.000Z', data };
}
