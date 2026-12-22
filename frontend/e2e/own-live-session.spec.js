import { test, expect } from '@playwright/test';
import { API_URL, befriend, createUser, loginViaUi, requestToJoin, startSession, trackPageErrors } from './helpers';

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

test('a live card counts the people in the room', async ({ page }) => {
  const errors = trackPageErrors(page);
  const host = await createUser('host');
  const guest = await createUser('guest');
  await befriend(host, guest);
  const session = await startSession(host, 'Study together');
  await loginViaUi(page, host);
  await page.goto('/feed');
  const card = page.locator('.feed-card', { hasText: 'Study together' });
  await expect(card).toContainText('1 participant');

  const join = await requestToJoin(guest, session.id);
  const accepted = await fetch(`${API_URL}/sessions/${session.id}/join-requests/${join.id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${host.token}` },
    body: JSON.stringify({ decision: 'ACCEPT' }),
  });
  expect(accepted.ok).toBe(true);

  // The feed refreshes by itself while a session is running.
  await expect(card).toContainText('2 participants', { timeout: 15_000 });
  expect(errors).toEqual([]);
});
