import { test, expect } from '@playwright/test';
import { befriend, createUser, loginViaUi, requestToJoin, startSession, trackPageErrors } from './helpers';

test('host accepts a join request and chats with the joiner in the room panel', async ({ page }) => {
  const errors = trackPageErrors(page);
  const [host, guest] = [await createUser('host'), await createUser('guest')];
  await befriend(host, guest);
  const session = await startSession(host, 'Focus block');
  await requestToJoin(guest, session.id);

  await loginViaUi(page, host);
  await page.goto('/');
  await page.getByRole('button', { name: /^Room/ }).click();
  await expect(page.locator('.home-room-panel')).toBeVisible();

  await page.click('.home-room-panel-tab >> text=Requests');
  await expect(page.locator('.home-room-request-item')).toContainText(guest.username);
  await page.click('.home-room-request-actions button >> text=Accept');
  await expect(page.locator('.home-room-request-item')).toHaveCount(0);

  await page.click('.home-room-panel-tab >> text=Participants');
  await expect(page.locator('.home-room-participant-list')).toContainText(guest.username);

  await page.click('.home-room-panel-tab >> text=Chat');
  await page.fill('.home-room-chat-composer input', 'hello room');
  await page.click('.home-room-chat-composer button[type=submit]');
  await expect(page.locator('.home-room-chat-item.own')).toContainText('hello room');

  expect(errors).toEqual([]);
});
