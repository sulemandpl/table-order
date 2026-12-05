// Browser-test helpers for U3: a clean board, order moves and cancels through U1's APIs (never the database).
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { closeTable, placeOrder } from '../u1-walking-skeleton/helpers.ts';

export { blockStream, dropStreams, mockupsDir, placeOrder, waitLive } from '../u1-walking-skeleton/helpers.ts';

/** Closes every open visit through U1's test hook, so the board starts with 10 Free tables. */
export async function clearBoard(request: APIRequestContext): Promise<void> {
  const res = await request.get('/api/tables');
  expect(res.status()).toBe(200);
  const { tables } = (await res.json()) as { tables: Array<{ id: number; currentVisitId: string | null }> };
  for (const table of tables) {
    if (table.currentVisitId) await closeTable(request, table.id);
  }
}

/** Marks every menu item available again, so a test's sold-out mark never leaks into the next. */
export async function resetMenu(request: APIRequestContext): Promise<void> {
  const res = await request.get('/api/menu');
  expect(res.status()).toBe(200);
  const { categories } = (await res.json()) as { categories: Array<{ items: Array<{ id: string; soldOut: boolean }> }> };
  for (const item of categories.flatMap((c) => c.items)) {
    if (item.soldOut) {
      const put = await request.put(`/api/menu/items/${item.id}/availability`, { data: { soldOut: false } });
      expect(put.status()).toBe(200);
    }
  }
}

export async function moveOrder(request: APIRequestContext, number: number, from: string, to: string): Promise<void> {
  const res = await request.post(`/api/orders/${number}/status`, { data: { from, to } });
  expect(res.status(), await res.text()).toBe(200);
}

export async function cancelOrder(request: APIRequestContext, tableId: number, number: number): Promise<void> {
  const res = await request.post(`/api/tables/${tableId}/orders/${number}/cancel`);
  expect(res.status(), await res.text()).toBe(200);
}

export async function setSoldOut(request: APIRequestContext, itemId: string, soldOut: boolean): Promise<void> {
  const res = await request.put(`/api/menu/items/${itemId}/availability`, { data: { soldOut } });
  expect(res.status(), await res.text()).toBe(200);
}

/** Opens the board and waits until it is live and loaded. */
export async function openBoard(page: Page): Promise<void> {
  await page.goto('/staff');
  await expect(page.getByTestId('staff-shell')).toHaveAttribute('data-live', 'live');
  await expect(page.getByTestId('table-card-10')).toBeVisible();
}

/**
 * The mockup's board state, built through the order API: Table 2 and 9 with one Completed order, Table 3 with
 * Completed, Preparing and a New order, Table 5 with Completed, Cancelled, Preparing and a New order, and
 * Table 7 with a New order. Answers the order numbers by the mockup's names.
 */
export async function arrangeMockupBoard(request: APIRequestContext): Promise<Record<string, { number: number; tableId: number }>> {
  await clearBoard(request);
  const placed: Record<string, { number: number; tableId: number }> = {};
  const place = async (name: string, tableId: number, lines: Array<[string, number]>) => {
    const visit = await currentVisit(request, tableId);
    const order = await placeOrder(request, tableId, lines, visit);
    placed[name] = { number: order.number, tableId };
    return order.number;
  };
  // in the mockup's order-number order: #8, #9, #11 ... #18
  await moveTo(request, await place('#8', 9, [['chocolate-lava-cake', 1], ['fresh-lemonade', 1]]), 'COMPLETED');
  await moveTo(request, await place('#9', 3, [['garden-soup', 1]]), 'COMPLETED');
  await moveTo(request, await place('#11', 2, [['chicken-burger', 1], ['sparkling-water', 1]]), 'COMPLETED');
  await moveTo(request, await place('#12', 5, [['mushroom-risotto', 1]]), 'COMPLETED');
  await cancelOrder(request, 5, await place('#13', 5, [['crispy-calamari', 1]]));
  await moveTo(request, await place('#14', 3, [['chicken-burger', 2]]), 'PREPARING');
  await moveTo(request, await place('#15', 5, [['tomato-bruschetta', 1], ['margherita-pizza', 1], ['fresh-lemonade', 2]]), 'PREPARING');
  await place('#16', 5, [['iced-coffee', 2]]);
  await place('#17', 3, [['lemon-cheesecake', 2], ['iced-coffee', 1]]);
  await place('#18', 7, [['garden-soup', 2], ['vanilla-ice-cream', 1]]);
  return placed;
}

async function currentVisit(request: APIRequestContext, tableId: number): Promise<string | null> {
  const res = await request.get(`/api/tables/${tableId}`);
  expect(res.status()).toBe(200);
  return ((await res.json()) as { currentVisitId: string | null }).currentVisitId;
}

async function moveTo(request: APIRequestContext, number: number, status: 'PREPARING' | 'COMPLETED'): Promise<void> {
  await moveOrder(request, number, 'PENDING', 'PREPARING');
  if (status === 'COMPLETED') await moveOrder(request, number, 'PREPARING', 'COMPLETED');
}
