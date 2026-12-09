// U5 Sign out and the end of a sign-in (US1.5; BR1.3, BR1.8): Sign out in the staff header ends this browser's
// sign-in at once; a sign-in that ends while a page is open (12 hours, or signed out elsewhere) sends that page to
// "Please sign in again". The staff clock is moved with the test hook and put back after.
import { expect, test } from '@playwright/test';
import { SIGNED_OUT } from '../staff-state.ts';
import { setStaffClock, signIn } from '../../test/helpers/staff.ts';
import { dropStreams, waitLive } from './helpers.ts';

test.use({ storageState: SIGNED_OUT });

test.afterEach(async ({ request }) => {
  await setStaffClock(request, 0);
});

// Bug the tests caught: the server closes this browser's own staff stream with staff.signed_out when it signs
// out, and the shell took that for a sign-in that ended elsewhere, showing "Please sign in again".
test('regression: Sign out shows "Staff sign-in", not "Please sign in again", and staff calls are refused', async ({ page }) => {
  await signIn(page);
  await page.goto('/staff');
  await waitLive(page, 'staff-shell');
  await expect(page.getByTestId('staff-nav').getByRole('link', { name: 'Kitchen board' })).toHaveAttribute('aria-current', 'page');
  await page.getByTestId('sign-out').click();
  await expect(page.getByTestId('pin-screen')).toBeVisible();
  await expect(page.getByTestId('pin-title')).toHaveText('Staff sign-in');
  const board = await page.request.get('/api/board');
  expect(board.status()).toBe(401);
  expect((await board.json()).error.code).toBe('SIGN_IN_REQUIRED');
  await page.reload();
  await expect(page.getByTestId('pin-screen')).toBeVisible();
});

test('a sign-in that ends while the board is open shows "Please sign in again"', async ({ page }) => {
  await signIn(page);
  await page.goto('/staff');
  await waitLive(page, 'staff-shell');
  // 12 hours and a minute later the sign-in has ended. The stream drops (as a network blip would); the page cannot
  // read a 401 from a stream, so it asks GET /api/staff/session, hears signedIn false and shows the PIN (BR1.8).
  await setStaffClock(page.request, 12 * 60 * 60 * 1000 + 60_000);
  await dropStreams(page.request);
  await expect(page.getByTestId('pin-screen')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('pin-title')).toHaveText('Please sign in again');
  await expect(page.getByTestId('pin-screen')).toContainText('Your sign-in on this device has ended. Enter the staff PIN to carry on.');
  await setStaffClock(page.request, 0);
  await page.getByTestId('pin-input').fill(process.env.STAFF_PIN ?? '');
  await page.getByTestId('pin-submit').click();
  await expect(page.getByTestId('staff-shell')).toBeVisible();
});

test('signing out with the same sign-in elsewhere sends this open page to "Please sign in again" (staff.signed_out)', async ({ page, browser }) => {
  await signIn(page);
  await page.goto('/staff/tables/3');
  await waitLive(page, 'staff-shell');
  const cookies = await page.context().cookies();
  const other = await browser.newContext({ storageState: { cookies, origins: [] } });
  const res = await other.request.delete('/api/staff/session');
  expect(res.status()).toBe(204);
  await other.close();
  await expect(page.getByTestId('pin-screen')).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId('pin-title')).toHaveText('Please sign in again');
});
