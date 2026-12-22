import { test, expect } from '@playwright/test';
import { createUser, loginViaUi, startSession, trackPageErrors } from './helpers';

test('your own running session is live in the feed', async ({ page }) => {
  const errors = trackPageErrors(page);
  const user = await createUser('mine');
  await startSession(user, 'Running now');
  await loginViaUi(page, user);
  await page.goto('/feed');

  const card = page.locator('.feed-card', { hasText: 'Running now' });
  await expect(card.locator('.feed-status-badge')).toHaveText('Live');
  await expect(page.getByText('Live now')).toBeVisible();

  await page.getByRole('button', { name: 'Live', exact: true }).click();
  await expect(card).toBeVisible();
  await page.getByRole('button', { name: 'Finished', exact: true }).click();
  await expect(card).toHaveCount(0);

  expect(errors).toEqual([]);
});
