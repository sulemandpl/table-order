// Browser-test helpers for U9. U1 to U8's helpers are reused as they are; these add a diner phone on its own
// browser context, closing a table while the phone is open (so the phone shows "This table was closed" with the
// rating smileys), rating through the API from another phone id (set-up only), and the staff Sales and Ratings
// pages. The browser tests share one database for the whole run (scripts/e2e-server.mjs starts it fresh), so the
// specs check figures relative to what was there before, never absolute counts.
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { freeTable, placeOrderV2, resetMenu, waitLive, type V2Line } from '../u5-foundation/helpers.ts';
import { closeFromBill } from '../u7-kitchen-extras/helpers.ts';
import { openPhone } from '../u8-order-recovery/helpers.ts';

export { mockupsDir } from '../u5-foundation/helpers.ts';
export { closeFromBill, freeTable, openPhone, placeOrderV2, resetMenu, waitLive, type V2Line };

export const CALAMARI: V2Line = { itemId: 'crispy-calamari', quantity: 1 };
export const BURGER: V2Line = { itemId: 'chicken-burger', quantity: 1, choiceIds: ['spice:mild'] };
export const LEMONADE: V2Line = { itemId: 'fresh-lemonade', quantity: 1, choiceIds: ['size:regular'] };
export const SOUP: V2Line = { itemId: 'garden-soup', quantity: 1 };
export const COFFEE: V2Line = { itemId: 'iced-coffee', quantity: 1, choiceIds: ['size:regular'] };

/** The open visit of a table (it must have one). */
export async function visitOf(request: APIRequestContext, tableId: number): Promise<string> {
  const res = await request.get(`/api/tables/${tableId}`);
  const { currentVisitId } = (await res.json()) as { currentVisitId: string | null };
  expect(currentVisitId, `table ${tableId} has an open visit`).toBeTruthy();
  return currentVisitId!;
}

/** Closes the open visit through the test route (set-up only); every open phone shows "This table was closed". */
export async function closeVisit(request: APIRequestContext, tableId: number): Promise<string> {
  const res = await request.post(`/api/test/tables/${tableId}/close-visit`);
  expect(res.status(), await res.text()).toBe(200);
  return ((await res.json()) as { visitId: string }).visitId;
}

/**
 * Places the lines on the table, opens a diner phone on /table/<id>/orders, then closes the table: the phone shows
 * "This table was closed" with the rating card. Answers the phone and the closed visit.
 */
export async function closedPhone(
  browser: import('@playwright/test').Browser,
  request: APIRequestContext,
  tableId: number,
  lines: V2Line[],
  close: (tableId: number) => Promise<unknown> = (id) => closeVisit(request, id),
): Promise<{ phone: Page; visitId: string }> {
  await freeTable(request, tableId);
  const { visitId } = await placeOrderV2(request, tableId, lines);
  const phone = await openPhone(browser, tableId, '/orders');
  await expect(phone.getByText(/Order #\d+/).first()).toBeVisible();
  await close(tableId);
  await expect(phone.getByTestId('table-closed')).toBeVisible();
  await expect(phone.getByTestId('rating-card')).toBeVisible();
  return { phone, visitId };
}

/** Rates a dish from another phone id through the diner API (set-up only). */
export async function rateViaApi(request: APIRequestContext, tableId: number, visitId: string, itemId: string, rating: 'happy' | 'neutral' | 'unhappy', phoneId: string): Promise<void> {
  const res = await request.put(`/api/tables/${tableId}/visits/${visitId}/ratings/${itemId}`, { data: { phoneId, rating } });
  expect(res.status(), await res.text()).toBe(200);
}

/** A closed visit on the table with the lines, without a phone (set-up only). */
export async function closedVisitViaApi(request: APIRequestContext, tableId: number, lines: V2Line[]): Promise<string> {
  await freeTable(request, tableId);
  await placeOrderV2(request, tableId, lines);
  return closeVisit(request, tableId);
}

/** Today's ratings as the staff API answers them. */
export async function ratingsToday(request: APIRequestContext) {
  const res = await request.get('/api/ratings/today');
  expect(res.status(), await res.text()).toBe(200);
  return (await res.json()) as {
    date: string;
    enoughRatings: boolean;
    dishes: Array<{ itemId: string; name: string; happy: number; neutral: number; unhappy: number; total: number; ranked: boolean }>;
  };
}

/** The last 30 days as the staff API answers them, newest first. */
export async function salesDays(request: APIRequestContext) {
  const res = await request.get('/api/sales/days');
  expect(res.status(), await res.text()).toBe(200);
  return ((await res.json()) as { days: Array<{ date: string; visits: number; takingsCents: number }> }).days;
}

/** Opens a staff page (signed in) and waits for the live stream and the screen to load. */
export async function openStaff(page: Page, path: string, screen: 'sales-screen' | 'ratings-screen'): Promise<void> {
  await page.goto(path);
  await waitLive(page, 'staff-shell');
  await expect(page.getByTestId(screen)).toHaveAttribute('data-state', /^(days|day|ready|failed)$/);
}
