// Plain text and reduced motion (U3; BR4.1, BR4.2).
// The seed's names hold no markup and no API renames an item, so the markup case answers GET /api/board and
// GET /api/menu with Playwright's page.route: the real screens render the answers exactly as the server would send them.
import { expect, test, type Page } from '@playwright/test';
import { clearBoard, openBoard, placeOrder } from './helpers.ts';

const MARKUP = '<img src=x onerror="window.__xss=1"><b>Soup</b> & <script>window.__xss=2</script>';

function boardWithMarkup() {
  const now = new Date().toISOString();
  return {
    tables: Array.from({ length: 10 }, (_, i) => {
      const tableId = i + 1;
      const orders =
        tableId === 4
          ? [
              {
                number: 901,
                tableId: 4,
                visitId: 'v-markup',
                status: 'PENDING',
                isNew: true,
                placedAt: now,
                statusChangedAt: now,
                subtotalCents: 550,
                lines: [{ itemId: 'garden-soup', itemName: MARKUP, unitPriceCents: 550, quantity: 1, lineTotalCents: 550 }],
              },
            ]
          : [];
      return { tableId, label: `Table ${tableId}`, visitId: orders.length ? 'v-markup' : null, orders };
    }),
  };
}

function menuWithMarkup() {
  return {
    categories: [
      {
        id: 'starters',
        name: 'Starters',
        position: 1,
        items: [{ id: 'garden-soup', categoryId: 'starters', name: MARKUP, description: '', priceCents: 550, image: '🥣', soldOut: false, position: 1 }],
      },
    ],
  };
}

async function runningMotion(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    document
      .getAnimations()
      .filter((a) => a.playState === 'running')
      .map((a) => `${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? 'animation'} on ${(a.effect as KeyframeEffect | null)?.target?.className ?? '?'}`),
  );
}

test.describe('U3 plain text (BR4.1)', () => {
  test('an order line and a menu item whose names hold markup show the characters as written', async ({ page }) => {
    await page.route('**/api/board', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(boardWithMarkup()) }));
    await page.route('**/api/menu', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(menuWithMarkup()) }));
    await openBoard(page);

    const ticket = page.getByTestId('ticket-901');
    // v2 (U8, US6.1): a Pending line also holds the "Unavailable" and "Delayed" marks, so the name is read from its own span.
    await expect(ticket.locator('li > span').first()).toHaveText(`1×${MARKUP}`);
    await expect(ticket.locator('img, b, script')).toHaveCount(0);

    await page.getByTestId('menu-availability-button').click();
    const row = page.getByTestId('avail-row-garden-soup');
    await expect(row.locator('.nm')).toHaveText(`🥣${MARKUP}`);
    await expect(row.locator('img, b, script')).toHaveCount(0);
    await expect(page.getByTestId('avail-switch-garden-soup')).toHaveAttribute('aria-label', `${MARKUP} sold out`);

    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  });
});

test.describe('U3 reduced motion (BR4.2)', () => {
  test.use({ reducedMotion: 'reduce' });

  test.beforeEach(async ({ request }) => {
    await clearBoard(request);
  });

  test('with reduced motion the New ticket does not glow and nothing animates or transitions', async ({ page, request }) => {
    await openBoard(page);
    const order = await placeOrder(request, 5, [['iced-coffee', 1]]);
    const ticket = page.getByTestId(`ticket-${order.number}`);
    await expect(ticket).toHaveClass(/new/, { timeout: 2000 });

    expect(await ticket.evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
    expect(await runningMotion(page)).toEqual([]);

    // a live move, the panel opening and a switch: still no motion
    await page.getByTestId(`move-${order.number}`).click();
    await expect(page.getByTestId(`ticket-status-${order.number}`)).toHaveText('🍳Preparing');
    await page.getByTestId('menu-availability-button').click();
    await expect(page.getByTestId('availability-panel')).toBeVisible();
    expect(await runningMotion(page)).toEqual([]);

    const durations = await page.evaluate(() =>
      ['.tick', '.tcard', '.move', '.chip', '.btn', '.drawer', '.switch .track', '.live .dot'].flatMap((selector) =>
        [...document.querySelectorAll(selector)].map((el) => {
          const style = getComputedStyle(el);
          return { selector, transition: style.transitionDuration, animation: style.animationName };
        }),
      ),
    );
    expect(durations.length).toBeGreaterThan(10);
    for (const d of durations) {
      expect(d.transition.split(',').every((v) => v.trim() === '0s'), `${d.selector} transition ${d.transition}`).toBe(true);
      expect(d.animation, `${d.selector} animation`).toBe('none');
    }
  });

  test.describe('without reduced motion (control)', () => {
    test.use({ reducedMotion: 'no-preference' });

    test('the New ticket glows, so the reduced-motion check above is not empty', async ({ page, request }) => {
      await openBoard(page);
      const order = await placeOrder(request, 6, [['garden-soup', 1]]);
      const ticket = page.getByTestId(`ticket-${order.number}`);
      await expect(ticket).toHaveClass(/new/, { timeout: 2000 });
      expect(await ticket.evaluate((el) => getComputedStyle(el).animationName)).toBe('glow');
    });
  });
});
