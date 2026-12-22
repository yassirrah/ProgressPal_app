import { test, expect } from '@playwright/test';
import { createUser, loginViaUi } from './helpers';

test('a page that fails to load leaves the rest of the app usable', async ({ page }) => {
  await loginViaUi(page, await createUser('crash'));
  await page.route(/\/components\/Friends\.jsx/, (route) => route.abort());
  await page.goto('/friends');

  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reload' })).toBeVisible();

  // The menu still works, and the next page starts clean.
  await page.getByRole('link', { name: 'My Sessions', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My Sessions', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Something went wrong' })).toHaveCount(0);
});
