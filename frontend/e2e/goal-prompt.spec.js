import { expect, test } from '@playwright/test';
import { createUser, loginViaUi, trackPageErrors } from './helpers.js';

test('the goal-reached prompt still opens when pausing is slow', async ({ page }) => {
  const errors = trackPageErrors(page);
  const user = await createUser('slowgoal');
  // Longer than the timer's one-second tick, as on a poor connection.
  await page.route('**/sessions/*/pause', async (route) => {
    const response = await route.fetch();
    await new Promise((resolve) => { setTimeout(resolve, 2500); });
    await route.fulfill({ response });
  });

  await loginViaUi(page, user);
  await page.goto('/');
  await page.locator('.home-more-options-header').click();
  await page.locator('.home-goal-toggle-button').click();
  await page.getByPlaceholder(/^e\.g\. 5h20m1s/).fill('5s');
  await page.getByRole('button', { name: 'Start Session' }).click();

  await expect(page.getByRole('dialog')).toContainText('You reached your time goal', { timeout: 20_000 });
  await page.getByRole('button', { name: 'Keep going' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(errors).toEqual([]);
});
