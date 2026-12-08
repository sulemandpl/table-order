// Menu availability (U3; US3.3; BR3.1 to BR3.3): the side panel, "Saving…", sold out reaching an open diner
// page within 2 seconds, available again, live changes from another screen, a failed save, and the keyboard.
import { expect, test, type Page } from '@playwright/test';
import { clearBoard, dropStreams, openBoard, resetMenu, setSoldOut, waitLive } from './helpers.ts';

/** Presses an item's switch where staff press it: on its visible track and word. */
async function flip(page: Page, itemId: string): Promise<void> {
  await page.getByTestId(`avail-row-${itemId}`).locator('label.switch').click();
}

test.describe('U3 menu availability', () => {
  test.beforeEach(async ({ request }) => {
    await clearBoard(request);
    await resetMenu(request);
  });
  test.afterEach(async ({ request }) => {
    await resetMenu(request);
  });

  test('the panel opens beside the board with all 12 items by category; Escape returns focus to the button', async ({ page }) => {
    await openBoard(page);
    const button = page.getByTestId('menu-availability-button');
    await button.click();
    const panel = page.getByTestId('availability-panel');
    await expect(panel).toBeVisible();
    await expect(page.getByTestId('availability-heading')).toBeFocused();
    await expect(panel.locator('h3')).toHaveText(['Starters', 'Mains', 'Desserts', 'Drinks']);
    await expect(panel.getByRole('switch')).toHaveCount(12);
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    // the board is not dimmed and stays usable beside the panel
    await expect(page.locator('.drawer-scrim, .scrim')).toHaveCount(0);
    const board = await page.getByTestId('board-grid').boundingBox();
    const drawer = await panel.boundingBox();
    expect(board!.x + board!.width).toBeLessThanOrEqual(drawer!.x);
    // 400 px wide; sub-pixel layout can report 400.00006
    expect(drawer!.width).toBeCloseTo(400, 1);

    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(button).toBeFocused();

    await button.click();
    await page.getByTestId('availability-close').click();
    await expect(page.getByTestId('availability-panel')).toHaveCount(0);
    await expect(button).toBeFocused();
  });

  test('marking an item sold out shows "⊘ Sold out" and reaches an open diner page within 2 seconds; then available again', async ({ browser, page, request }) => {
    const dinerContext = await browser.newContext();
    const diner = await dinerContext.newPage();
    try {
      await diner.goto('/table/2');
      await waitLive(diner);
      await openBoard(page);
      await page.getByTestId('menu-availability-button').click();

      const toggle = page.getByTestId('avail-switch-mushroom-risotto');
      const word = page.getByTestId('avail-state-mushroom-risotto');
      await expect(word).toHaveText('Available');
      const savedAt = Date.now();
      await flip(page, 'mushroom-risotto');
      await expect(word).toHaveText('⊘ Sold out');
      await expect(toggle).toBeChecked();
      await expect(diner.getByTestId('diner-shell')).toHaveAttribute('data-last-event', 'item.availability_changed', { timeout: 2000 });
      expect(Date.now() - savedAt).toBeLessThan(2000);
      const menu = await (await request.get('/api/menu')).json();
      const risotto = menu.categories.flatMap((c: { items: Array<{ id: string; soldOut: boolean }> }) => c.items).find((i: { id: string }) => i.id === 'mushroom-risotto');
      expect(risotto.soldOut).toBe(true);

      await flip(page, 'mushroom-risotto');
      await expect(word).toHaveText('Available');
      await expect(toggle).not.toBeChecked();
    } finally {
      await dinerContext.close();
    }
  });

  test('"Saving…" shows while the save is out; a failed save puts the switch back with the server sentence', async ({ page }) => {
    await openBoard(page);
    await page.getByTestId('menu-availability-button').click();
    let release: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/api/menu/items/*/availability', async (route) => {
      await held;
      await route.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ error: { code: 'ITEM_NOT_FOUND', message: 'This menu item does not exist.' } }) });
    });
    const toggle = page.getByTestId('avail-switch-garden-soup');
    await flip(page, 'garden-soup');
    await expect(page.getByTestId('avail-state-garden-soup')).toHaveText('Saving…');
    await expect(toggle).toBeDisabled();
    release();
    await expect(page.getByTestId('avail-error-garden-soup')).toHaveText('This menu item does not exist.');
    await expect(page.getByTestId('avail-state-garden-soup')).toHaveText('Available');
    await expect(toggle).not.toBeChecked();
  });

  test('a sold-out change made on another staff screen reaches the open panel within 2 seconds', async ({ page, request }) => {
    await openBoard(page);
    await page.getByTestId('menu-availability-button').click();
    await expect(page.getByTestId('avail-state-iced-coffee')).toHaveText('Available');
    await setSoldOut(request, 'iced-coffee', true);
    await expect(page.getByTestId('avail-state-iced-coffee')).toHaveText('⊘ Sold out', { timeout: 2000 });
    await expect(page.getByTestId('avail-switch-iced-coffee')).toBeChecked();
  });

  test('a menu reload that fails keeps the switches and shows "We couldn\'t load the menu" with "Try again"', async ({ page, request }) => {
    await openBoard(page);
    await page.getByTestId('menu-availability-button').click();
    await expect(page.getByTestId('avail-state-iced-coffee')).toHaveText('Available');

    // The next stream connection names a stream the server never had, so it answers stream.reload (C4);
    // the menu reload that follows fails.
    let failMenu = true;
    await page.route('**/api/menu', (route) =>
      failMenu
        ? route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: { code: 'INTERNAL_ERROR', message: 'Boom.' } }) })
        : route.continue(),
    );
    await page.route('**/api/events**', (route) => {
      const url = new URL(route.request().url());
      if (url.searchParams.has('streamId')) url.searchParams.set('streamId', 'not-this-stream');
      return route.continue({ url: url.toString() });
    });
    await dropStreams(request);

    const notice = page.getByTestId('menu-error');
    await expect(notice).toContainText("We couldn't load the menu");
    await expect(notice).toHaveAttribute('role', 'alert');
    await expect(page.getByTestId('avail-state-iced-coffee')).toHaveText('Available');

    await setSoldOut(request, 'iced-coffee', true);
    failMenu = false;
    await page.getByTestId('menu-retry').click();
    await expect(page.getByTestId('menu-error')).toHaveCount(0);
    await expect(page.getByTestId('avail-state-iced-coffee')).toHaveText('⊘ Sold out');
  });

  test('regression: the panel never covers the board, not even while it opens', async ({ page }) => {
    await openBoard(page);
    // Press the button and measure two frames later, while any opening motion would still be running.
    const overlap = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          document.querySelector<HTMLButtonElement>('[data-testid="menu-availability-button"]')!.click();
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              const board = document.querySelector('[data-testid="board-grid"]')!.getBoundingClientRect();
              const panel = document.querySelector('[data-testid="availability-panel"]')!;
              // the panel's resting left edge: the window width minus its 400 px
              const panelLeft = document.documentElement.clientWidth - panel.getBoundingClientRect().width;
              resolve(board.right - panelLeft);
            }),
          );
        }),
    );
    expect(overlap).toBeLessThanOrEqual(0);
  });

  test('the switches work from the keyboard', async ({ page }) => {
    await openBoard(page);
    await page.getByTestId('menu-availability-button').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('availability-heading')).toBeFocused();
    // Wait for the menu to land, so the switches exist before tabbing to them
    // (in the full run the Tab could come before the panel's menu load finished).
    await expect(page.getByTestId('avail-switch-tomato-bruschetta')).toBeVisible();
    await page.keyboard.press('Tab'); // ✕
    await expect(page.getByTestId('availability-close')).toBeFocused();
    await page.keyboard.press('Tab'); // first switch
    await expect(page.getByTestId('avail-switch-tomato-bruschetta')).toBeFocused();
    await page.keyboard.press('Space');
    await expect(page.getByTestId('avail-state-tomato-bruschetta')).toHaveText('⊘ Sold out');
  });
});
