// U5 reduced motion (BR5.4): when the device asks for reduced motion, the sheets, the 🛎 button, the live dot and
// the PIN shake do not move; without it, the sheet does animate (so the check is not empty).
import { expect, test } from '@playwright/test';
import { SIGNED_OUT } from '../staff-state.ts';
import { freeTable, runningAnimations } from './helpers.ts';

const TABLE = 10;

test.beforeAll(async ({ request }) => {
  await freeTable(request, TABLE);
});

test('without reduced motion the options sheet rises (the check below is not empty)', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto(`/table/${TABLE}`);
  await page.getByTestId('add-chicken-burger').click();
  await expect(page.getByTestId('options-sheet')).toBeVisible();
  expect(await page.getByTestId('options-sheet').evaluate((el) => getComputedStyle(el).animationName)).not.toBe('none');
});

test('with reduced motion nothing animates on the diner screens, sheets included', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(`/table/${TABLE}`);
  await expect(page.getByTestId('diner-shell')).toBeVisible();
  await page.getByTestId('add-chicken-burger').click();
  await expect(page.getByTestId('options-sheet')).toBeVisible();
  expect(await page.getByTestId('options-sheet').evaluate((el) => getComputedStyle(el).animationName)).toBe('none');
  expect(await runningAnimations(page)).toBe(0);
  await page.keyboard.press('Escape');
  await page.getByTestId('service-button').click();
  await page.getByTestId('open-allergies').click();
  await page.getByTestId('allergen-milk').check();
  expect(await runningAnimations(page)).toBe(0);
});

test.describe('staff', () => {
  test.use({ storageState: SIGNED_OUT });

  test('with reduced motion the PIN screen does not shake or move', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/staff');
    await page.getByTestId('pin-key-1').click();
    expect(await page.getByTestId('pin-key-1').evaluate((el) => getComputedStyle(el).transitionDuration)).toMatch(/^0s/);
    expect(await runningAnimations(page)).toBe(0);
  });
});
