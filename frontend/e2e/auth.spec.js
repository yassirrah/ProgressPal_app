import { test, expect } from '@playwright/test';
import { API_URL, createUser, loginViaUi, trackPageErrors } from './helpers';

test('a registered user can sign in with email and password', async ({ page }) => {
  const errors = trackPageErrors(page);
  const user = await createUser('login');

  await loginViaUi(page, user);
  await expect(page.locator('#home-activity-select')).toBeVisible();

  expect(errors).toEqual([]);
});

test('protected API endpoints reject anonymous callers', async ({ request }) => {
  for (const path of ['/me/account', '/feed', '/friends', '/me/notifications/unread-count']) {
    const response = await request.get(`${API_URL}${path}`);
    expect(response.status(), path).toBe(401);
  }
});
