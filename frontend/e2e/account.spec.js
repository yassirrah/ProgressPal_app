import { test, expect } from '@playwright/test';
import { createUser, loginViaUi } from './helpers';

test('the account form appears only once your details have loaded', async ({ page }) => {
  await loginViaUi(page, await createUser('slowacct'));

  let release;
  const held = new Promise((resolve) => { release = resolve; });
  await page.route('**/api/me/account', async (route) => { await held; await route.continue(); });
  await page.goto('/account');
  await expect(page.getByText('Loading...')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save Changes' })).toHaveCount(0);

  release();
  await expect(page.getByRole('button', { name: 'Save Changes' })).toBeVisible();
});

test('a failed load offers no form, so nothing can be overwritten', async ({ page }) => {
  await loginViaUi(page, await createUser('noacct'));
  await page.route('**/api/me/account', (route) => route.abort());
  await page.goto('/account');

  await expect(page.locator('.message-error')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Save Changes' })).toHaveCount(0);
});
