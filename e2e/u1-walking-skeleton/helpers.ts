// Browser-test helpers for U1: API calls through Playwright's request context, cart set-up, stream drops.
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, type APIRequestContext, type Page } from '@playwright/test';

let keyCounter = 0;
export function newKey(): string {
  keyCounter += 1;
  return `e2e-${Date.now()}-${process.pid}-${keyCounter}`.padEnd(20, 'x');
}

export async function placeOrder(
  request: APIRequestContext,
  tableId: number,
  lines: Array<[string, number]>,
  visitId: string | null = null,
): Promise<{ number: number; visitId: string }> {
  const res = await request.post(`/api/tables/${tableId}/orders`, {
    data: { visitId, idempotencyKey: newKey(), lines: lines.map(([itemId, quantity]) => ({ itemId, quantity })) },
  });
  expect(res.status(), await res.text()).toBe(201);
  return res.json();
}

/** Closes the table's open visit through the test hook (ENABLE_TEST_HOOKS=1), as Billing will in U4. */
export async function closeTable(request: APIRequestContext, tableId: number): Promise<void> {
  const res = await request.post(`/api/test/tables/${tableId}/close-visit`);
  expect(res.status(), await res.text()).toBe(200);
}

/** Ends every open live stream on the server, as a dropped network would. */
export async function dropStreams(request: APIRequestContext): Promise<void> {
  const res = await request.post('/api/test/streams/drop');
  expect(res.status()).toBe(200);
}

/** Stores a cart on the device for a table, then reloads so the shell reads it. */
export async function seedCart(page: Page, tableId: number, lines: Array<[string, number]>): Promise<void> {
  await page.evaluate(
    ({ tableId: id, lines: entries }) => {
      localStorage.setItem(
        `table-order:cart:${id}`,
        JSON.stringify({ tableId: id, visitId: null, lines: entries.map(([itemId, quantity]) => ({ itemId, quantity })), submissionKey: null, closedNotice: false }),
      );
    },
    { tableId, lines },
  );
  await page.reload();
}

/** Blocks the live stream so a reconnect cannot succeed until unblock() runs. */
export async function blockStream(page: Page): Promise<() => Promise<void>> {
  const pattern = '**/api/events**';
  await page.route(pattern, (route) => route.abort('connectionrefused'));
  return () => page.unroute(pattern);
}

export async function waitLive(page: Page, testId: 'diner-shell' | 'staff-shell' = 'diner-shell'): Promise<void> {
  await expect(page.getByTestId(testId)).toHaveAttribute('data-live', 'live');
}

/** The approved refined mockups in the intent record (read-only). */
export function mockupsDir(): string {
  const intents = resolve('aidlc', 'spaces');
  for (const space of existsSync(intents) ? readdirSync(intents) : []) {
    const base = join(intents, space, 'intents');
    if (!existsSync(base)) continue;
    for (const intent of readdirSync(base)) {
      const dir = join(base, intent, 'inception', 'refined-mockups', 'mockups');
      if (existsSync(join(dir, 'menu.html'))) return dir;
    }
  }
  throw new Error('The refined mockups (inception/refined-mockups/mockups/menu.html) were not found under aidlc/spaces/.');
}
