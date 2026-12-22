import { test, expect } from '@playwright/test';
import { API_URL, befriend, createUser, loginViaUi, startSession, trackPageErrors } from './helpers';

// A 1x1 PNG.
const PHOTO = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpMIQAAAABJRU5ErkJggg==',
  'base64',
);

const loaded = (locator) => expect.poll(() => locator.evaluate((img) => img.complete && img.naturalWidth)).toBeGreaterThan(0);

test('an uploaded photo is shown from its own address and stays out of the feed data', async ({ page, browser }) => {
  const errors = trackPageErrors(page);
  const owner = await createUser('photo');
  const friend = await createUser('viewer');
  await befriend(owner, friend);
  await startSession(owner, 'Portrait', { stop: true });

  await loginViaUi(page, owner);
  await page.goto('/account');
  await page.setInputFiles('#account-profile-file', { name: 'me.png', mimeType: 'image/png', buffer: PHOTO });
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByText('Account updated successfully.')).toBeVisible();

  const preview = page.locator('.account-photo-preview');
  await expect(preview).toHaveAttribute('src', /\/api\/avatars\//);
  await loaded(preview);
  const address = await preview.getAttribute('src');

  // Saving again, and after a reload, keeps the same photo.
  await page.reload();
  await expect(preview).toHaveAttribute('src', address);
  await page.getByRole('button', { name: 'Save Changes' }).click();
  await expect(page.getByText('Account updated successfully.')).toBeVisible();
  await expect(preview).toHaveAttribute('src', address);

  const feed = await (await fetch(`${API_URL}/feed`, { headers: { Authorization: `Bearer ${friend.token}` } })).text();
  expect(feed).toContain('/api/avatars/');
  expect(feed).not.toContain('base64');

  const friendContext = await browser.newContext();
  const friendPage = await friendContext.newPage();
  await loginViaUi(friendPage, friend);
  await friendPage.goto('/feed');
  await loaded(friendPage.locator('.feed-card img[src*="/api/avatars/"]').first());
  await friendContext.close();

  expect(errors).toEqual([]);
});
