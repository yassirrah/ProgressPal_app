import { test, expect } from '@playwright/test';
import { createUser, loginViaUi, startSession, trackPageErrors } from './helpers';

async function openSessionTools(page) {
  const toggle = page.locator('.session-tools-toggle');
  if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click();
}

test('start a session, then stop it and see the completion summary', async ({ page }) => {
  const errors = trackPageErrors(page);
  await loginViaUi(page, await createUser('timer'));

  await page.goto('/');
  await page.selectOption('#home-activity-select', { index: 1 });
  await page.click('#home-quick-start-form button[type=submit]');
  await expect(page.locator('.live-end-button').first()).toBeVisible();

  await page.click('.live-end-button.live-action-button');
  const confirm = page.locator('button.danger-soft-button.live-end-button');
  if (await confirm.count()) await confirm.first().click();

  await expect(page.locator('.session-complete-modal')).toBeVisible();
  await expect(page.locator('.session-complete-feed-line')).toContainText('Private');
  // The dimmed background covers the window, not just the page content.
  const overlay = await page.locator('.session-complete-overlay').boundingBox();
  expect(overlay).toMatchObject({ x: 0, y: 0, ...page.viewportSize() });
  await page.fill('#session-complete-reflection', 'felt good');
  await page.click('.session-complete-done-button');
  await expect(page.locator('.session-complete-modal')).toHaveCount(0);

  await page.goto('/my-sessions');
  await expect(page.locator('.my-session-note')).toHaveText('felt good');

  expect(errors).toEqual([]);
});

test('the live note reaches the server, survives a lost browser draft and a failed save', async ({ page }) => {
  const errors = trackPageErrors(page);
  const user = await createUser('notes');
  await startSession(user, 'note taking', { visibility: 'FRIENDS' });
  await loginViaUi(page, user);

  await page.goto('/');
  await openSessionTools(page);
  await page.fill('#live-quick-note', 'first idea');
  await expect(page.locator('.session-tools-note-save')).toContainText('Saved.');

  await page.evaluate(() => {
    Object.keys(localStorage).filter((key) => key.startsWith('progresspal-live-note-'))
      .forEach((key) => localStorage.removeItem(key));
  });
  await page.reload();
  await openSessionTools(page);
  await expect(page.locator('#live-quick-note')).toHaveValue('first idea');

  // Stop right after typing, with note saves failing: the summary must not lose the text.
  await page.route('**/note', (route) => route.abort());
  await page.fill('#live-quick-note', 'final idea');
  await page.click('.live-end-button.live-action-button');
  const confirm = page.locator('button.danger-soft-button.live-end-button');
  if (await confirm.count()) await confirm.first().click();
  await expect(page.locator('.session-complete-feed-line')).toContainText('friends');
  await expect(page.locator('#session-complete-reflection')).toHaveValue('final idea');
  await page.click('.session-complete-done-button');
  await expect(page.locator('.session-complete-modal [role=alert]')).toBeVisible();

  await page.unroute('**/note');
  await page.click('.session-complete-done-button');
  await expect(page.locator('.session-complete-modal')).toHaveCount(0);
  await page.goto('/my-sessions');
  await expect(page.locator('.my-session-note')).toHaveText('final idea');

  expect(errors).toEqual([]);
});
