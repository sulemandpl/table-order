// U7 chime switch (US7.2; BR18.4, BR18.5; AC7.2.2): "🔔 Chime on" / "🔕 Chime muted" in the board header, kept on
// this browser across a reload; after a reload the hint "Click anywhere to turn the chime on" shows until the first
// click or key press; a board reached by signing in needs no click. The tone itself is not checked. Runs in
// Chromium by default and in WebKit with E2E_BROWSERS=chromium,webkit. Table 5, freed afterwards.
import { expect, test } from '@playwright/test';
import { SIGNED_OUT } from '../staff-state.ts';
import { signIn } from '../../test/helpers/staff.ts';
import { MUTE_KEY, cleanTables, openBoard, placeOrderV2 } from './helpers.ts';

const TABLE = 5;

test.afterAll(async ({ request }) => {
  // the last test runs signed out, so this request context signs in first
  await signIn(request);
  await cleanTables(request, [TABLE]);
});

test('muting the chime is kept after a reload; a muted board still outlines a new order (AC7.2.2)', async ({ page, request }) => {
  await cleanTables(request, [TABLE]);
  await openBoard(page);
  const toggle = page.getByTestId('chime-switch');
  // a switch, checked while the chime is on; its name is its visible words
  await expect(page.getByRole('switch', { name: 'Chime on', exact: true })).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-checked', 'true');
  await expect(toggle).toHaveAccessibleName('Chime on');
  await expect(page.getByTestId('chime-label')).toHaveText('🔔 Chime on');

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
  await expect(toggle).toHaveAccessibleName('Chime muted');
  await expect(page.getByTestId('chime-label')).toHaveText('🔕 Chime muted');
  expect(await page.evaluate((key) => localStorage.getItem(key), MUTE_KEY)).toBe('1');

  await page.reload();
  await expect(page.getByTestId('chime-label')).toHaveText('🔕 Chime muted');
  await expect(page.getByTestId('chime-switch')).toHaveAttribute('aria-checked', 'false');
  // muted: no hint, and a new order is still outlined
  await expect(page.getByTestId('chime-hint')).toHaveCount(0);
  await expect(page.getByTestId('staff-shell')).toHaveAttribute('data-live', 'live');
  const order = await placeOrderV2(request, TABLE, [{ itemId: 'crispy-calamari', quantity: 1 }]);
  await expect(page.getByTestId(`ticket-${order.number}`)).toHaveAttribute('data-arrived', 'true', { timeout: 2000 });

  // turned on again: the saved setting is removed
  await page.getByTestId('chime-switch').click();
  await expect(page.getByTestId('chime-label')).toHaveText('🔔 Chime on');
  expect(await page.evaluate((key) => localStorage.getItem(key), MUTE_KEY)).toBeNull();
});

test('after a reload the hint shows until the first click anywhere, then goes (BR18.4)', async ({ page }) => {
  // no page.evaluate before the reload: Playwright runs it as a user gesture, which the browser keeps over a reload
  await openBoard(page);
  await page.reload();
  await expect(page.getByTestId('staff-shell')).toHaveAttribute('data-live', 'live');
  const hint = page.getByTestId('chime-hint');
  await expect(hint).toHaveText('Click anywhere to turn the chime on');
  // a click on the page, not on the switch
  await page.getByTestId('table-card-1').locator('h2').click();
  await expect(hint).toHaveCount(0);
  await expect(page.getByTestId('chime-label')).toHaveText('🔔 Chime on');
});

// Bug the tests caught: the board took the browser's own "page was activated" flag as the first click, but scripts
// run with a user gesture set it too (and it outlives a reload), so the hint did not show after a reload.
test('regression: after a reload the hint shows although a script ran on the page with no click or key press', async ({ page }) => {
  await openBoard(page);
  await page.evaluate(() => document.title);
  await page.reload();
  await page.evaluate(() => document.title);
  await expect(page.getByTestId('staff-shell')).toHaveAttribute('data-live', 'live');
  await expect(page.getByTestId('chime-switch')).toBeVisible();
  await page.evaluate(() => document.title);
  await expect(page.getByTestId('chime-hint')).toBeVisible();
});

test('after a reload a key press also allows sound (BR18.4)', async ({ page }) => {
  await openBoard(page);
  await page.reload();
  await expect(page.getByTestId('chime-hint')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByTestId('chime-hint')).toHaveCount(0);
});

test.describe('signed out', () => {
  test.use({ storageState: SIGNED_OUT });

  test('a board reached by signing in on the PIN screen needs no click: no hint', async ({ page }) => {
    const pin = process.env.STAFF_PIN;
    if (!pin) throw new Error('STAFF_PIN is not set.');
    await page.goto('/staff');
    await expect(page.getByTestId('pin-screen')).toBeVisible();
    for (const digit of pin) await page.getByTestId(`pin-key-${digit}`).click();
    await page.getByTestId('pin-submit').click();
    await expect(page.getByTestId('chime-switch')).toBeVisible();
    await expect(page.getByTestId('chime-label')).toHaveText('🔔 Chime on');
    await expect(page.getByTestId('chime-hint')).toHaveCount(0);
  });
});
