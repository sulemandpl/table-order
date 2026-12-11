// Browser-test helpers for U7. U1 to U5's helpers are reused as they are; these add placing an order and calling
// the waiter or asking for the bill from the diner's own page /table/<id>, closing a table from its bill, the board
// header's chime switch, and setting the browser clock with Playwright's page.clock. Every spec ends the calls it
// opened and frees its tables, so no other Unit's spec sees them.
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { endCalls, freeTable, placeOrderV2, seedCartV2, waitLive, type V2Line } from '../u5-foundation/helpers.ts';

export { mockupsDir } from '../u5-foundation/helpers.ts';
export { endCalls, freeTable, placeOrderV2, waitLive, type V2Line };
export { moveOrder } from '../u2-diner-screens/helpers.ts';

/** The chime's saved setting on the browser (BR18.5). */
export const MUTE_KEY = 'table-order:chime-muted';

/** Ends every open call and frees the tables, so a spec starts and ends clean. */
export async function cleanTables(request: APIRequestContext, tables: number[]): Promise<void> {
  await endCalls(request);
  for (const table of tables) await freeTable(request, table);
}

/** Opens the kitchen board on a signed-in page and waits until it is live and loaded. */
export async function openBoard(page: Page): Promise<void> {
  await page.goto('/staff');
  await expect(page.getByTestId('staff-shell')).toHaveAttribute('data-live', 'live');
  await expect(page.getByTestId('table-card-10')).toBeVisible();
  await expect(page.getByTestId('chime-switch')).toBeVisible();
}

/** A diner places an order from /table/<id>: the cart is set on the phone, then "Place order". Answers its number. */
export async function placeOrderOnPhone(phone: Page, tableId: number, lines: V2Line[]): Promise<number> {
  await phone.goto(`/table/${tableId}`);
  await seedCartV2(phone, tableId, lines);
  await phone.goto(`/table/${tableId}/cart`);
  await phone.getByTestId('place-order').click();
  await expect(phone.getByTestId('placed-number')).toHaveText(/^Order #\d+$/);
  const text = (await phone.getByTestId('placed-number').textContent()) ?? '';
  return Number(text.replace(/\D/g, ''));
}

/** A diner taps "Call the waiter" or "Ask for the bill" in the 🛎 sheet of /table/<id> (US8.1). */
export async function callFromPhone(phone: Page, tableId: number, type: 'waiter' | 'bill'): Promise<void> {
  if (!new RegExp(`/table/${tableId}(/|$)`).test(new URL(phone.url()).pathname)) await phone.goto(`/table/${tableId}`);
  const sheet = phone.getByTestId('service-sheet');
  if (!(await sheet.isVisible())) await phone.getByTestId('service-button').click();
  await sheet.getByTestId(`call-${type}`).click();
  await expect(sheet.getByTestId(`call-${type}-waiting`)).toHaveText('✓ Waiting');
}

/** Staff close the table from its bill: every order Completed first (through the API), then Close table (C7). */
export async function closeFromBill(page: Page, request: APIRequestContext, tableId: number): Promise<void> {
  const res = await request.get(`/api/tables/${tableId}/orders`);
  expect(res.status()).toBe(200);
  const { orders } = (await res.json()) as { orders: Array<{ number: number; status: string }> };
  for (const order of orders) {
    if (order.status === 'PENDING') {
      const move = await request.post(`/api/orders/${order.number}/status`, { data: { from: 'PENDING', to: 'PREPARING' } });
      expect(move.status(), await move.text()).toBe(200);
    }
    if (order.status === 'PENDING' || order.status === 'PREPARING') {
      const move = await request.post(`/api/orders/${order.number}/status`, { data: { from: 'PREPARING', to: 'COMPLETED' } });
      expect(move.status(), await move.text()).toBe(200);
    }
  }
  await page.goto(`/staff/tables/${tableId}`);
  await expect(page.getByTestId('staff-shell')).toHaveAttribute('data-live', 'live');
  await expect(page.getByTestId('close-table')).toBeEnabled();
  await page.getByTestId('close-table').click();
  await page.getByTestId('confirm-close').click();
  await expect(page).toHaveURL(/\/staff$/);
}

/** Opens a staff call for a table through U5's diner route (set-up only), as the 🛎 sheet does. */
export async function openCallViaApi(request: APIRequestContext, tableId: number, type: 'waiter' | 'bill'): Promise<string> {
  const table = await request.get(`/api/tables/${tableId}`);
  const { currentVisitId } = (await table.json()) as { currentVisitId: string | null };
  expect(currentVisitId, `table ${tableId} has an open visit`).toBeTruthy();
  const res = await request.post(`/api/tables/${tableId}/calls`, { data: { type, visitId: currentVisitId } });
  expect(res.status(), await res.text()).toBe(201);
  return ((await res.json()) as { callId: string }).callId;
}

/**
 * Installs Playwright's clock in the browser, `msAfter` milliseconds ahead of now, before the board opens. The
 * clock then moves only when the test runs it (page.clock.runFor), which fires the board's 30-second tick.
 */
export async function installBoardClock(page: Page, msAfter: number): Promise<void> {
  await page.clock.install({ time: new Date(Date.now() + msAfter) });
}

/**
 * Makes the board read chosen orders as placed `minutes` ago: the real GET /api/board answer, with only placedAt
 * moved (the server always stamps the real time, and orders cannot be placed in the past through the API).
 */
export async function ageOrders(page: Page, ages: Record<number, number>): Promise<void> {
  await page.route('**/api/board', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { tables: Array<{ orders: Array<{ number: number; placedAt: string }> }> };
    for (const table of body.tables) {
      for (const order of table.orders) {
        const minutes = ages[order.number];
        if (minutes !== undefined) order.placedAt = new Date(Date.now() - minutes * 60_000 - 5_000).toISOString();
      }
    }
    await route.fulfill({ response, json: body });
  });
}

/** The animation name on a ticket's outline layer (::after), so reduced motion can be checked. */
export async function outlineAnimation(page: Page, testId: string): Promise<{ animation: string; border: string }> {
  return page.getByTestId(testId).evaluate((el) => {
    const style = getComputedStyle(el, '::after');
    return { animation: style.animationName, border: style.borderTopStyle };
  });
}
