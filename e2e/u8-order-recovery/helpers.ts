// Browser-test helpers for U8. U1 to U7's helpers are reused as they are; these add orders on two tables, marking
// a dish from the kitchen board, the diner's recovery sheet, and moving the recovery clock through the test route
// (ENABLE_TEST_HOOKS=1 only). Every spec settles the offers it made, frees its tables and makes the menu orderable
// again, so no other spec sees them.
import { expect, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { freeTable, placeOrderV2, resetMenu, setAllergies, waitLive, type V2Line } from '../u5-foundation/helpers.ts';
import { openBoard } from '../u7-kitchen-extras/helpers.ts';

export { mockupsDir } from '../u5-foundation/helpers.ts';
export { moveOrder } from '../u2-diner-screens/helpers.ts';
export { freeTable, openBoard, placeOrderV2, resetMenu, setAllergies, waitLive, type V2Line };

export const RISOTTO: V2Line = { itemId: 'mushroom-risotto', quantity: 1, choiceIds: ['spice:medium'] };
export const PIZZA_MILD: V2Line = { itemId: 'margherita-pizza', quantity: 1, choiceIds: ['spice:mild'] };
export const COFFEE: V2Line = { itemId: 'iced-coffee', quantity: 1, choiceIds: ['size:regular'] };
export const SIX_MINUTES = 6 * 60_000;

/** Moves Recovery's clock (test hooks only); 0 puts it back. */
export async function setRecoveryClock(request: APIRequestContext, offsetMs: number): Promise<void> {
  const res = await request.post('/api/test/recovery/clock', { data: { offsetMs } });
  expect(res.status(), await res.text()).toBe(200);
}

/** Runs the settle check now (test hooks only). */
export async function settleNow(request: APIRequestContext): Promise<{ settled: string[]; closed: string[]; failed: string[] }> {
  const res = await request.post('/api/test/recovery/settle-now');
  expect(res.status(), await res.text()).toBe(200);
  return res.json();
}

/** Lets 5 minutes pass for Recovery and settles every offer that is due, then puts the clock back. */
export async function passFiveMinutes(request: APIRequestContext) {
  await setRecoveryClock(request, SIX_MINUTES);
  try {
    return await settleNow(request);
  } finally {
    await setRecoveryClock(request, 0);
  }
}

/** The open offers, as the board reads them (staff). */
export async function openOffers(request: APIRequestContext): Promise<Array<{ offerId: string; tableId: number; lineId: string; kind: string }>> {
  const res = await request.get('/api/recovery/marks');
  expect(res.status(), await res.text()).toBe(200);
  return ((await res.json()) as { offers: Array<{ offerId: string; tableId: number; lineId: string; kind: string }> }).offers;
}

/** Marks a dish through the staff API (set-up only; the specs mark from the board). */
export async function markViaApi(request: APIRequestContext, itemId: string, kind: 'unavailable' | 'delayed') {
  const res = await request.post('/api/recovery/marks', { data: { itemId, kind } });
  expect(res.status(), await res.text()).toBe(201);
  return ((await res.json()) as { offers: Array<{ offerId: string; tableId: number; lineId: string; number: number }> }).offers;
}

/** Settles every open offer, frees the tables and makes every dish orderable again. */
export async function cleanRecovery(request: APIRequestContext, tables: number[]): Promise<void> {
  if ((await openOffers(request)).length > 0) await passFiveMinutes(request);
  for (const table of tables) await freeTable(request, table);
  await resetMenu(request);
}

/** The lines of a table's orders, with their lineId, as the API answers them. */
export async function tableOrders(request: APIRequestContext, tableId: number) {
  const res = await request.get(`/api/tables/${tableId}/orders`);
  expect(res.status()).toBe(200);
  return ((await res.json()) as {
    visitId: string | null;
    orders: Array<{ number: number; status: string; subtotalCents: number; lines: Array<{ lineId: string; itemId: string; itemName: string; state: string; removedReason: string | null }> }>;
  }).orders;
}

/** Presses a ticket line's mark on the kitchen board. */
export async function markFromBoard(page: Page, lineId: string, kind: 'unavailable' | 'delayed'): Promise<void> {
  await page.getByTestId(`mark-${kind}-${lineId}`).click();
  await expect(page.getByTestId(`mark-${kind}-${lineId}`)).toHaveAttribute('aria-pressed', 'true');
}

/** A diner phone (its own browser context, not signed in) on /table/<id>, live. */
export async function openPhone(browser: Browser, tableId: number, path = '', allergies: string[] = []): Promise<Page> {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] }, viewport: { width: 390, height: 844 } });
  const phone = await context.newPage();
  await phone.goto(`/table/${tableId}${path}`);
  if (allergies.length > 0) await setAllergies(phone, allergies);
  await waitLive(phone, 'diner-shell');
  return phone;
}

export { openBoard as openKitchenBoard };
