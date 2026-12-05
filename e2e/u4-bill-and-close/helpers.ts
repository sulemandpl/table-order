// Browser-test helpers for U4. U1's helpers are reused as they are; these add the staff moves the bill needs
// (move, cancel, sold-out) through U1's APIs, never the database, and a clean-up that frees the tables a spec used.
import { expect, type APIRequestContext, type Page } from '@playwright/test';

export { closeTable, dropStreams, mockupsDir, placeOrder, seedCart, waitLive } from '../u1-walking-skeleton/helpers.ts';

/** Staff move an order one step (C3). */
export async function moveOrder(
  request: APIRequestContext,
  number: number,
  from: 'PENDING' | 'PREPARING',
  to: 'PREPARING' | 'COMPLETED',
): Promise<void> {
  const res = await request.post(`/api/orders/${number}/status`, { data: { from, to } });
  expect(res.status(), await res.text()).toBe(200);
}

/** Moves an order from Pending to Completed. */
export async function completeOrder(request: APIRequestContext, number: number): Promise<void> {
  await moveOrder(request, number, 'PENDING', 'PREPARING');
  await moveOrder(request, number, 'PREPARING', 'COMPLETED');
}

/** The diner cancels a Pending order (C3). */
export async function cancelOrder(request: APIRequestContext, tableId: number, number: number): Promise<void> {
  const res = await request.post(`/api/tables/${tableId}/orders/${number}/cancel`);
  expect(res.status(), await res.text()).toBe(200);
}

/** Staff mark an item sold out or available (C1). */
export async function setSoldOut(request: APIRequestContext, itemId: string, soldOut: boolean): Promise<void> {
  const res = await request.put(`/api/menu/items/${itemId}/availability`, { data: { soldOut } });
  expect(res.status(), await res.text()).toBe(200);
}

/** Every menu item available again, so a spec's sold-out mark never leaks into the next. */
export async function resetMenu(request: APIRequestContext): Promise<void> {
  const res = await request.get('/api/menu');
  expect(res.status()).toBe(200);
  const { categories } = (await res.json()) as { categories: Array<{ items: Array<{ id: string; soldOut: boolean }> }> };
  for (const item of categories.flatMap((category) => category.items)) {
    if (item.soldOut) await setSoldOut(request, item.id, false);
  }
}

/** Closes the table's open visit, if it has one, through U1's test hook, so the table is free again. */
export async function freeTable(request: APIRequestContext, tableId: number): Promise<void> {
  const res = await request.post(`/api/test/tables/${tableId}/close-visit`);
  expect([200, 409], await res.text()).toContain(res.status());
}

/** The table's open visit, or null when it is free. */
export async function currentVisitId(request: APIRequestContext, tableId: number): Promise<string | null> {
  const res = await request.get(`/api/tables/${tableId}`);
  expect(res.status()).toBe(200);
  return ((await res.json()) as { currentVisitId: string | null }).currentVisitId;
}

/** Opens the Table bill screen and waits until it is live and the bill has loaded. */
export async function openBill(page: Page, tableId: number): Promise<void> {
  await page.goto(`/staff/tables/${tableId}`);
  await expect(page.getByTestId('staff-shell')).toHaveAttribute('data-live', 'live');
  await expect(page.getByTestId('screen-bill')).toHaveAttribute('data-state', /^(open-orders|nothing-to-close|ready-to-close|all-cancelled)$/);
}
