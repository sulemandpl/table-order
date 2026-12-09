// U5 PIN screen (US1.2, US1.4; BR1.3, BR1.5): every staff page shows it until signed in; wrong PINs say how many
// tries are left; the 5th starts the wait with a countdown. The PIN comes from STAFF_PIN (set in the test config);
// a wrong PIN is made from it so it can never match. The wrong-PIN counts are reset after every test.
import { expect, test, type Page } from '@playwright/test';
import { SIGNED_OUT } from '../staff-state.ts';
import { resetSignInAttempts } from '../../test/helpers/staff.ts';

test.use({ storageState: SIGNED_OUT });

const pin = () => {
  const value = process.env.STAFF_PIN;
  if (!value) throw new Error('STAFF_PIN is not set.');
  return value;
};
/** A PIN of the same length that is not the staff PIN. */
const wrongPin = () => pin().replace(/\d$/, (d) => String((Number(d) + 1) % 10));

async function typeOnKeypad(page: Page, digits: string) {
  for (const digit of digits) await page.getByTestId(`pin-key-${digit}`).click();
}

test.afterEach(async ({ request }) => {
  await resetSignInAttempts(request);
});

test('every staff page shows the PIN screen until signed in, then opens', async ({ page }) => {
  for (const path of ['/staff', '/staff/tables/3']) {
    await page.goto(path);
    await expect(page.getByTestId('pin-screen')).toBeVisible();
    await expect(page.getByTestId('pin-title')).toHaveText('Staff sign-in');
    await expect(page.getByTestId('staff-shell')).toHaveCount(0);
  }
  await page.goto('/staff');
  await expect(page.getByTestId('pin-submit')).toBeDisabled();
  await typeOnKeypad(page, pin().slice(0, 3));
  await expect(page.getByTestId('pin-dots').locator('span.on')).toHaveCount(3);
  await expect(page.getByTestId('pin-submit')).toBeDisabled();
  await page.getByTestId('pin-key-back').click();
  await expect(page.getByTestId('pin-dots').locator('span.on')).toHaveCount(2);
  await page.getByTestId('pin-key-clear').click();
  await expect(page.getByTestId('pin-dots').locator('span.on')).toHaveCount(0);
  await typeOnKeypad(page, pin());
  await page.getByTestId('pin-submit').click();
  await expect(page.getByTestId('staff-shell')).toBeVisible();
  await expect(page.getByTestId('screen-title')).toHaveText('Kitchen board');
  await page.reload();
  await expect(page.getByTestId('staff-shell')).toBeVisible();
});

test('a wrong PIN says how many tries are left; the 5th starts the wait with a countdown', async ({ page }) => {
  await page.goto('/staff');
  for (let tries = 4; tries >= 1; tries -= 1) {
    await page.getByTestId('pin-input').fill(wrongPin());
    await page.getByTestId('pin-submit').click();
    await expect(page.getByTestId('pin-message')).toHaveText(`That PIN isn't right. ${tries} ${tries === 1 ? 'try' : 'tries'} left before a short wait.`);
    await expect(page.getByTestId('pin-screen')).toHaveAttribute('data-state', 'wrong');
  }
  await page.getByTestId('pin-input').fill(wrongPin());
  await page.getByTestId('pin-submit').click();
  const message = page.getByTestId('pin-message');
  await expect(message).toHaveText(/^Too many wrong PINs\. Try again in \d+ seconds\.$/);
  await expect(page.getByTestId('pin-key-1')).toBeDisabled();
  const first = Number(/(\d+)/.exec((await message.textContent()) ?? '')?.[1]);
  await expect.poll(async () => Number(/(\d+)/.exec((await message.textContent()) ?? '')?.[1]), { timeout: 5000 }).toBeLessThan(first);
  // Even the right PIN is refused during the wait (checked through the API, the keypad is locked).
  const during = await page.request.post('/api/staff/session', { data: { pin: pin() } });
  expect(during.status()).toBe(429);
  await resetSignInAttempts(page.request);
  await page.reload();
  await page.getByTestId('pin-input').fill(pin());
  await page.getByTestId('pin-submit').click();
  await expect(page.getByTestId('staff-shell')).toBeVisible();
});
