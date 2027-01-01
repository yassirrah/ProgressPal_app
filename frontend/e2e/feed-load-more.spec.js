import { expect, test } from '@playwright/test';
import { befriend, createUser, loginViaUi, startSession, trackPageErrors } from './helpers.js';

test('older sessions on the feed can be loaded', async ({ page }) => {
  const errors = trackPageErrors(page);
  const me = await createUser('reader');
  const friend = await createUser('writer');
  await befriend(me, friend);
  // One more than a page, oldest first.
  for (let i = 1; i <= 21; i += 1) {
    await startSession(friend, `Chapter ${String(i).padStart(2, '0')}`, { stop: true });
  }

  await loginViaUi(page, me);
  await page.goto('/feed');
  const cards = page.locator('.feed-card');
  await expect(cards).toHaveCount(20);
  await expect(page.getByText('Chapter 01')).toHaveCount(0);

  await page.getByRole('button', { name: 'Load more' }).click();
  await expect(page.getByText('Chapter 01')).toBeVisible();
  await expect(cards).toHaveCount(21);
  await expect(page.getByRole('button', { name: 'Load more' })).toHaveCount(0);
  expect(errors).toEqual([]);
});
