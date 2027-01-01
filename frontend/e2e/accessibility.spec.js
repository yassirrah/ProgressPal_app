import { test, expect } from '@playwright/test';
import { befriend, createUser, loginViaUi, startSession, trackPageErrors } from './helpers';

test('keyboard users can skip the navigation and stay inside the summary dialog', async ({ page }) => {
  const errors = trackPageErrors(page);
  const user = await createUser('keys');
  await startSession(user, 'Keyboard');
  await loginViaUi(page, user);
  await page.goto('/');
  await expect(page).toHaveTitle('Home · ProgressPal');

  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();

  await page.click('.live-end-button.live-action-button');
  const confirm = page.locator('button.danger-soft-button.live-end-button');
  if (await confirm.count()) await confirm.first().click();

  const dialog = page.getByRole('dialog', { name: 'Session complete' });
  const note = dialog.locator('textarea');
  const done = dialog.getByRole('button', { name: 'Done' });
  await expect(note).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(done).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(note).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(done).toBeFocused();

  // Escape saves what was typed, closes, and leaves focus somewhere useful.
  await note.fill('typed before Escape');
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('#main-content')).toBeFocused();
  await page.goto('/my-sessions');
  await expect(page.locator('.my-session-note')).toHaveText('typed before Escape');

  expect(errors).toEqual([]);
});

test('pages do not claim to be empty while loading, and removing a friend asks first', async ({ page }) => {
  const errors = trackPageErrors(page);
  const user = await createUser('slow');
  const friend = await createUser('pal');
  await befriend(user, friend);
  await loginViaUi(page, user);

  let release;
  const held = new Promise((resolve) => { release = resolve; });
  await page.route('**/api/friends**', async (route) => { await held; await route.continue(); });
  await page.goto('/friends');
  await expect(page.getByText('Loading friends...')).toBeVisible();
  await expect(page.getByText('No friends yet')).toHaveCount(0);
  release();

  const remove = page.getByRole('button', { name: 'Remove', exact: true });
  page.once('dialog', (dialog) => dialog.dismiss());
  await remove.click();
  await expect(remove).toBeVisible();

  page.once('dialog', (dialog) => dialog.accept());
  await remove.click();
  await expect(page.getByText('No friends yet')).toBeVisible();

  expect(errors).toEqual([]);
});

test('Home has a main heading and the notification button says how many are unread', async ({ page }) => {
  const errors = trackPageErrors(page);
  const user = await createUser('heard');
  const friend = await createUser('sender');
  await befriend(friend, user);
  await startSession(friend, 'Finished', { stop: true });
  await loginViaUi(page, user);
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1, name: 'Start a focused session' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Open notifications, \d+ unread$/ })).toBeVisible();
  expect(errors).toEqual([]);
});
