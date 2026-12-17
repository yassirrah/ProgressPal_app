import { test, expect } from '@playwright/test';
import { API_URL, addComment, befriend, createUser, loginViaUi, startSession, trackPageErrors } from './helpers';

test('a friend\'s session shows in the feed and can be commented on', async ({ page }) => {
  const errors = trackPageErrors(page);
  const [alice, bob] = [await createUser('alice'), await createUser('bob')];
  await befriend(alice, bob);
  await startSession(bob, 'Bob evening run', { stop: true });

  await loginViaUi(page, alice);
  await page.goto('/feed');
  const card = page.locator('.feed-card', { hasText: 'Bob evening run' });
  await expect(card).toBeVisible();

  await card.locator('.feed-comment-button').click();
  await card.locator('.feed-comment-form .feed-comment-input').fill('nice run');
  await card.locator('.feed-comment-form button[type=submit]').click();
  await expect(card.locator('.feed-comments-panel')).toContainText('nice run');

  expect(errors).toEqual([]);
});

test('comments from other people appear in an open panel without a reload', async ({ page }) => {
  test.setTimeout(90_000);
  const [alice, bob] = [await createUser('alice'), await createUser('bob')];
  await befriend(alice, bob);
  const session = await startSession(bob, 'Bob stretch', { stop: true });

  await loginViaUi(page, alice);
  await page.goto('/feed');
  const card = page.locator('.feed-card', { hasText: 'Bob stretch' });
  await card.locator('.feed-comment-button').click();
  await expect(card.locator('.feed-comment-form')).toBeVisible();

  await addComment(bob, session.id, 'bob says hi');
  // The feed polls every 15s when nothing is live.
  await expect(card.locator('.feed-comments-panel')).toContainText('bob says hi', { timeout: 40_000 });
  await expect(card.locator('.feed-action-count').last()).toHaveText('1');
});

test('suggested friends can be added from the feed sidebar', async ({ page }) => {
  const [alice, bob, carol] = [await createUser('alice'), await createUser('bob'), await createUser('carol')];
  await befriend(alice, bob);
  await befriend(bob, carol);

  await loginViaUi(page, alice);
  await page.goto('/feed');
  await expect(page.locator('.feed-suggest-name', { hasText: carol.username })).toBeVisible();

  await page.locator('.feed-suggest-item', { hasText: carol.username }).locator('.feed-suggest-add-button').click();
  await expect(page.locator('.feed-suggest-item', { hasText: carol.username })).toHaveCount(0);
});

test('reacting with fire shows a count, persists across reload and notifies the owner', async ({ page }) => {
  const errors = trackPageErrors(page);
  const [alice, bob] = [await createUser('alice'), await createUser('bob')];
  await befriend(alice, bob);
  await startSession(bob, 'Bob sprint', { stop: true });

  await loginViaUi(page, alice);
  await page.goto('/feed');
  const card = page.locator('.feed-card', { hasText: 'Bob sprint' });
  await card.getByTestId('feed-reaction-fire').click();
  await expect(card.getByTestId('feed-reaction-fire')).toHaveAttribute('aria-pressed', 'true');
  await expect(card.getByTestId('feed-reaction-fire')).toContainText('1');

  await page.reload();
  const again = page.locator('.feed-card', { hasText: 'Bob sprint' });
  await expect(again.getByTestId('feed-reaction-fire')).toHaveAttribute('aria-pressed', 'true');
  await expect(again.getByTestId('feed-reaction-clap')).toHaveAttribute('aria-pressed', 'false');

  const notifications = await (await fetch(`${API_URL}/me/notifications`, {
    headers: { Authorization: `Bearer ${bob.token}` },
  })).json();
  const rows = notifications.content || notifications;
  expect(rows.some((n) => /reacted .* to your session/.test(n.message))).toBe(true);
  expect(errors).toEqual([]);
});

test('cheering a friend\'s live session notifies them and is rate limited', async ({ page }) => {
  const errors = trackPageErrors(page);
  const [alice, bob] = [await createUser('alice'), await createUser('bob')];
  await befriend(alice, bob);
  await startSession(bob, 'Bob live grind');

  await loginViaUi(page, alice);
  await page.goto('/feed');
  const card = page.locator('.feed-card', { hasText: 'Bob live grind' });
  await card.getByTestId('feed-cheer').click();

  await expect.poll(async () => {
    const response = await fetch(`${API_URL}/me/notifications`, {
      headers: { Authorization: `Bearer ${bob.token}` },
    });
    const body = await response.json();
    return (body.content || body).some((n) => n.type === 'SESSION_CHEER');
  }).toBe(true);

  await card.getByTestId('feed-cheer').click();
  await expect(page.locator('.message-error')).toContainText('just cheered');
  expect(errors).toEqual([]);
});
