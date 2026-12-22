import { test, expect } from '@playwright/test';
import { createUser, loginViaUi, startSession, trackPageErrors } from './helpers';

const daysAgo = (count) => {
  const date = new Date();
  date.setDate(date.getDate() - count);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};

test('the streak covers history beyond the loaded sessions and lasts until a day is missed', async ({ page }) => {
  const errors = trackPageErrors(page);
  const user = await createUser('streak');
  await loginViaUi(page, user);
  // Sessions cannot be backdated through the API, so stand in for the history: six days up to yesterday.
  await page.route('**/api/me/activity-days**', (route) => route.fulfill({
    json: [6, 5, 4, 3, 2, 1].map((count) => ({ date: daysAgo(count), sessions: 1 })),
  }));

  await page.goto('/');
  await expect(page.getByText('6 day streak')).toBeVisible();
  await page.goto('/feed');
  await expect(page.locator('.feed-momentum-count')).toHaveText('6');

  // A session today extends it.
  await startSession(user, 'Today', { stop: true });
  await page.goto('/');
  await expect(page.getByText('7 day streak')).toBeVisible();

  expect(errors).toEqual([]);
});
