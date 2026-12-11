// U7 calls on the board (US8.1 board side, US8.2; BR19.1 to BR19.4, BR18.6, BR20.4): a call from /table/5 shows
// "🛎 Waiter" with Done and the calling ring within 2 seconds and is announced once; "🧾 Bill" follows the waiter;
// Done on the waiter call leaves the bill chip and the ring; closing the table from its bill clears them; a failed
// Done keeps the chip with the toast; under reduced motion the ring is still. Tables 5 and 6, freed afterwards.
import { expect, test } from '@playwright/test';
import { callFromPhone, cleanTables, closeFromBill, openBoard, openCallViaApi, placeOrderV2 } from './helpers.ts';

const TABLE = 5;
const OTHER = 6;

test.beforeEach(async ({ request }) => {
  await cleanTables(request, [TABLE, OTHER]);
});
test.afterAll(async ({ request }) => {
  await cleanTables(request, [TABLE, OTHER]);
});

test('a call from /table/5 shows the Waiter chip and the ring within 2 s; the bill follows the waiter (AC8.1.1, AC8.1.3)', async ({ page, request }) => {
  await placeOrderV2(request, TABLE, [{ itemId: 'garden-soup', quantity: 1 }]);
  await openBoard(page);
  const card = page.getByTestId(`table-card-${TABLE}`);
  await expect(card).toHaveAttribute('data-calling', 'false');

  const phone = await page.context().newPage();
  await phone.goto(`/table/${TABLE}`);
  await callFromPhone(phone, TABLE, 'waiter');
  const calledAt = Date.now();
  await expect(page.getByTestId(`call-label-${TABLE}-waiter`)).toHaveText('🛎 Waiter', { timeout: 2000 });
  expect(Date.now() - calledAt).toBeLessThan(2500);
  await expect(card).toHaveAttribute('data-calling', 'true');
  await expect(card).toHaveClass(/\bcalling\b/);
  expect(await card.evaluate((el) => getComputedStyle(el).animationName)).toBe('u7-callpulse');
  await expect(page.getByTestId(`call-done-${TABLE}-waiter`)).toHaveAccessibleName(`Done: waiter call at Table ${TABLE}`);
  await expect(page.getByTestId('call-announcer')).toHaveText(`Table ${TABLE} is calling the waiter`);

  await callFromPhone(phone, TABLE, 'bill');
  await expect(page.getByTestId(`calls-${TABLE}`).locator('.call > span')).toHaveText(['🛎 Waiter', '🧾 Bill'], { timeout: 2000 });
  await expect(page.getByTestId(`call-done-${TABLE}-bill`)).toHaveAccessibleName(`Done: bill request at Table ${TABLE}`);
  await expect(page.getByTestId('call-announcer')).toHaveText(`Table ${TABLE} is asking for the bill`);
  // other tables are untouched
  await expect(page.getByTestId(`table-card-${OTHER}`)).toHaveAttribute('data-calling', 'false');
  await phone.close();
});

test('Done on the waiter call leaves the bill chip and the ring; the diner\'s waiter notice goes (AC8.2.1, AC8.2.2)', async ({ page, request }) => {
  await placeOrderV2(request, TABLE, [{ itemId: 'garden-soup', quantity: 1 }]);
  const phone = await page.context().newPage();
  await phone.goto(`/table/${TABLE}`);
  await callFromPhone(phone, TABLE, 'waiter');
  await callFromPhone(phone, TABLE, 'bill');
  await openBoard(page);
  await expect(page.getByTestId(`call-${TABLE}-waiter`)).toBeVisible();

  const sent: string[] = [];
  page.on('request', (req) => {
    if (req.method() === 'POST' && /\/api\/calls\/[^/]+\/done$/.test(req.url())) sent.push(req.url());
  });
  await page.getByTestId(`call-done-${TABLE}-waiter`).dblclick();
  await expect(page.getByTestId(`call-${TABLE}-waiter`)).toHaveCount(0, { timeout: 2000 });
  expect(sent).toHaveLength(1);
  await expect(page.getByTestId(`call-${TABLE}-bill`)).toBeVisible();
  await expect(page.getByTestId(`table-card-${TABLE}`)).toHaveAttribute('data-calling', 'true');
  // the diner's phone: only the bill request is still waiting
  await expect(phone.getByTestId('call-waiter-waiting')).toHaveCount(0, { timeout: 2000 });
  await expect(phone.getByTestId('call-bill-waiting')).toHaveText('✓ Waiting');

  await page.getByTestId(`call-done-${TABLE}-bill`).click();
  await expect(page.getByTestId(`calls-${TABLE}`)).toHaveCount(0, { timeout: 2000 });
  await expect(page.getByTestId(`table-card-${TABLE}`)).toHaveAttribute('data-calling', 'false');
  await phone.close();
});

test('closing the table from its bill clears its calls and stops the ring (AC8.2.3)', async ({ page, request }) => {
  await placeOrderV2(request, TABLE, [{ itemId: 'garden-soup', quantity: 1 }]);
  await openCallViaApi(request, TABLE, 'waiter');
  await openCallViaApi(request, TABLE, 'bill');
  await openBoard(page);
  await expect(page.getByTestId(`calls-${TABLE}`).locator('.call')).toHaveCount(2);

  const bill = await page.context().newPage();
  await closeFromBill(bill, request, TABLE);
  await expect(page.getByTestId(`calls-${TABLE}`)).toHaveCount(0, { timeout: 2000 });
  await expect(page.getByTestId(`table-card-${TABLE}`)).toHaveAttribute('data-calling', 'false');
  await expect(page.getByTestId(`table-card-${TABLE}`)).toHaveAttribute('data-free', 'true');
  expect(((await (await request.get('/api/calls')).json()) as { calls: unknown[] }).calls).toEqual([]);
  await bill.close();
});

test('a failed Done keeps the chip, enables Done again and shows the toast (BR19.3)', async ({ page, request }) => {
  await placeOrderV2(request, OTHER, [{ itemId: 'garden-soup', quantity: 1 }]);
  await openCallViaApi(request, OTHER, 'waiter');
  await openBoard(page);
  await page.route('**/api/calls/*/done', (route) => route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong.' } }) }));
  await page.getByTestId(`call-done-${OTHER}-waiter`).click();
  await expect(page.getByTestId('board-toast-title')).toHaveText("Couldn't mark the call done. Try again.");
  await expect(page.getByTestId(`call-done-${OTHER}-waiter`)).toBeEnabled();
  await expect(page.getByTestId(`table-card-${OTHER}`)).toHaveAttribute('data-calling', 'true');
  await page.unroute('**/api/calls/*/done');
  await page.getByTestId(`call-done-${OTHER}-waiter`).click();
  await expect(page.getByTestId(`calls-${OTHER}`)).toHaveCount(0, { timeout: 2000 });
});

test('a call opened while the stream was down is shown after the reconnect (BR19.1)', async ({ page, request }) => {
  await placeOrderV2(request, OTHER, [{ itemId: 'garden-soup', quantity: 1 }]);
  await openBoard(page);
  await page.route('**/api/events**', (route) => route.abort('connectionrefused'));
  await request.post('/api/test/streams/drop');
  await expect(page.getByTestId('staff-shell')).not.toHaveAttribute('data-live', 'live');
  await openCallViaApi(request, OTHER, 'bill');
  await page.unroute('**/api/events**');
  await expect(page.getByTestId(`call-${OTHER}-bill`)).toBeVisible({ timeout: 5000 });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('an open call shows the ring without pulsing (AC8.2.4)', async ({ page, request }) => {
    await placeOrderV2(request, TABLE, [{ itemId: 'garden-soup', quantity: 1 }]);
    await openCallViaApi(request, TABLE, 'waiter');
    await openBoard(page);
    const card = page.getByTestId(`table-card-${TABLE}`);
    await expect(card).toHaveAttribute('data-calling', 'true');
    const style = await card.evaluate((el) => ({ animation: getComputedStyle(el).animationName, ring: getComputedStyle(el).boxShadow }));
    expect(style.animation).toBe('none');
    expect(style.ring).toContain('rgb(43, 38, 34) 0px 0px 0px 3px');
    expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0);
  });
});
