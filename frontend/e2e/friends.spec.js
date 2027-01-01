import { expect, test } from '@playwright/test';
import { befriend, createUser, loginViaUi, startSession, trackPageErrors } from './helpers.js';

test('a friend is shown as live only while they have a session running', async ({ page }) => {
  const errors = trackPageErrors(page);
  const me = await createUser('circle');
  const busy = await createUser('busy');
  const idle = await createUser('idle');
  await befriend(me, busy);
  await befriend(me, idle);
  await startSession(busy, 'Working now');
  await startSession(idle, 'Done earlier', { stop: true });

  await loginViaUi(page, me);
  await page.goto('/friends');
  const row = (friend) => page.locator('.friend-row-card', { hasText: friend.username });

  await expect(row(busy)).toContainText('Live now');
  await expect(row(busy).getByRole('button', { name: 'Join session' })).toBeVisible();
  await expect(row(idle).getByRole('button', { name: 'View profile', exact: true })).toBeVisible();
  await expect(row(idle).locator('.friend-activity')).toHaveCount(0);
  expect(errors).toEqual([]);
});
