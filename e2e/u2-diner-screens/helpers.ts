// Browser-test helpers for U2. U1's helpers are reused as they are; these add the staff-side moves the diner
// cannot make by hand (a sold-out mark, a status move) and a clean-up that frees the tables a spec used.
import { expect, type APIRequestContext, type Page } from '@playwright/test';

export { blockStream, closeTable, dropStreams, mockupsDir, placeOrder, seedCart, waitLive } from '../u1-walking-skeleton/helpers.ts';

export const SEED_ITEMS = [
  'tomato-bruschetta',
  'crispy-calamari',
  'garden-soup',
  'margherita-pizza',
  'chicken-burger',
  'mushroom-risotto',
  'chocolate-lava-cake',
  'lemon-cheesecake',
  'vanilla-ice-cream',
  'fresh-lemonade',
  'iced-coffee',
  'sparkling-water',
] as const;

/** Staff mark an item sold out or available (C1). */
export async function setSoldOut(request: APIRequestContext, itemId: string, soldOut: boolean): Promise<void> {
  const res = await request.put(`/api/menu/items/${itemId}/availability`, { data: { soldOut } });
  expect(res.status(), await res.text()).toBe(200);
}

/** Every seed item available again, so one spec's sold-out mark never leaks into the next. */
export async function resetMenu(request: APIRequestContext): Promise<void> {
  for (const itemId of SEED_ITEMS) await setSoldOut(request, itemId, false);
}

/** Staff move an order one step (C3). */
export async function moveOrder(request: APIRequestContext, number: number, from: 'PENDING' | 'PREPARING', to: 'PREPARING' | 'COMPLETED'): Promise<void> {
  const res = await request.post(`/api/orders/${number}/status`, { data: { from, to } });
  expect(res.status(), await res.text()).toBe(200);
}

/** The diner cancels a Pending order through the API (C3). */
export async function cancelOrder(request: APIRequestContext, tableId: number, number: number): Promise<void> {
  const res = await request.post(`/api/tables/${tableId}/orders/${number}/cancel`);
  expect(res.status(), await res.text()).toBe(200);
}

/** How many orders the table's current visit holds. */
export async function orderCount(request: APIRequestContext, tableId: number): Promise<number> {
  const res = await request.get(`/api/tables/${tableId}/orders`);
  expect(res.status()).toBe(200);
  return ((await res.json()) as { orders: unknown[] }).orders.length;
}

/** Closes the table's open visit, if it has one, through U1's test hook, so the table is free again. */
export async function freeTable(request: APIRequestContext, tableId: number): Promise<void> {
  const res = await request.post(`/api/test/tables/${tableId}/close-visit`);
  expect([200, 409], await res.text()).toContain(res.status());
}

/** True when the page is wider than the screen (sideways scrolling). */
export async function scrollsSideways(page: Page): Promise<boolean> {
  return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
}
