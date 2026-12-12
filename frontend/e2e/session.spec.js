import { test, expect } from '@playwright/test';
import { createUser, loginViaUi, trackPageErrors } from './helpers';

test('start a session, then stop it and see the completion summary', async ({ page }) => {
  const errors = trackPageErrors(page);
  await loginViaUi(page, await createUser('timer'));

  await page.goto('/');
  await page.selectOption('#home-activity-select', { index: 1 });
  await page.click('#home-quick-start-form button[type=submit]');
  await expect(page.locator('.live-end-button').first()).toBeVisible();

  await page.click('.live-end-button.live-action-button');
  const confirm = page.locator('button.danger-soft-button.live-end-button');
  if (await confirm.count()) await confirm.first().click();

  await expect(page.locator('.session-complete-modal')).toBeVisible();
  await page.fill('#session-complete-reflection', 'felt good');
  await page.click('.session-complete-done-button');
  await expect(page.locator('.session-complete-modal')).toHaveCount(0);

  expect(errors).toEqual([]);
});
