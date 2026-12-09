// Browser-test helpers for U5. U1's and U2's helpers are reused as they are; these add v2's cart lines with
// choices, orders with choices, allergies on the phone and calls.
import { existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { newKey } from '../u1-walking-skeleton/helpers.ts';

export { blockStream, closeTable, dropStreams, waitLive } from '../u1-walking-skeleton/helpers.ts';

/** The approved v2 refined mockups (the record whose mockups include staff-pin.html), read-only. */
export function mockupsDir(): string {
  const spaces = resolve('aidlc', 'spaces');
  for (const space of existsSync(spaces) ? readdirSync(spaces) : []) {
    const base = join(spaces, space, 'intents');
    if (!existsSync(base)) continue;
    for (const intent of readdirSync(base)) {
      const dir = join(base, intent, 'inception', 'refined-mockups', 'mockups');
      if (existsSync(join(dir, 'staff-pin.html'))) return dir;
    }
  }
  throw new Error('The v2 refined mockups (inception/refined-mockups/mockups/staff-pin.html) were not found under aidlc/spaces/.');
}
export { freeTable, resetMenu, setSoldOut } from '../u2-diner-screens/helpers.ts';

export type V2Line = { itemId: string; quantity: number; choiceIds?: string[] };

/** Stores a v2 cart on the device for a table (lines with their own ids and choices), then reloads. */
export async function seedCartV2(page: Page, tableId: number, lines: V2Line[]): Promise<void> {
  await page.evaluate(
    ({ id, entries }) => {
      localStorage.setItem(
        `table-order:cart:${id}`,
        JSON.stringify({
          tableId: id,
          visitId: null,
          lines: entries.map((line, index) => ({ cartLineId: line.choiceIds ? `${line.itemId}~seed${index}` : line.itemId, ...line })),
          submissionKey: null,
          closedNotice: false,
        }),
      );
    },
    { id: tableId, entries: lines },
  );
  await page.reload();
}

/** Places an order with choices through the API (C11). */
export async function placeOrderV2(request: APIRequestContext, tableId: number, lines: V2Line[], visitId: string | null = null): Promise<{ number: number; visitId: string }> {
  const res = await request.post(`/api/tables/${tableId}/orders`, { data: { visitId, idempotencyKey: newKey(), lines } });
  expect(res.status(), await res.text()).toBe(201);
  return res.json();
}

/** Sets this phone's allergies (BR4.1) and reloads. */
export async function setAllergies(page: Page, codes: string[]): Promise<void> {
  await page.evaluate((list) => {
    if (list.length === 0) localStorage.removeItem('table-order:allergies');
    else localStorage.setItem('table-order:allergies', JSON.stringify(list));
  }, codes);
  await page.reload();
}

/** Staff end every open call of a table (C12), so a spec's calls never leak into the next. */
export async function endCalls(request: APIRequestContext): Promise<void> {
  const res = await request.get('/api/calls');
  expect(res.status(), await res.text()).toBe(200);
  const { calls } = (await res.json()) as { calls: Array<{ callId: string }> };
  for (const call of calls) {
    const done = await request.post(`/api/calls/${call.callId}/done`);
    expect(done.status(), await done.text()).toBe(200);
  }
}

/** Every animation and transition on the page, as getAnimations() reports them (running or not finished). */
export async function runningAnimations(page: Page): Promise<number> {
  return page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
}
