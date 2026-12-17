import { test, expect } from '@playwright/test';
import { API_URL, createUser, loginViaUi, startSession, trackPageErrors } from './helpers';

test('host walks into the 2D study room, sits down and the position is shared', async ({ page }) => {
  const errors = trackPageErrors(page);
  const host = await createUser('host');
  const session = await startSession(host, 'Library block');

  await loginViaUi(page, host);
  await page.goto(`/sessions/${session.id}/room`);
  await expect(page.getByTestId('study-room-canvas')).toBeVisible();
  // Existing room chat is still there next to the scene.
  await expect(page.locator('.session-room-card--chat')).toBeVisible();

  await page.getByTestId('study-room-sit').click();

  await expect.poll(async () => {
    const response = await fetch(`${API_URL}/sessions/${session.id}/room/presence`, {
      headers: { Authorization: `Bearer ${host.token}` },
    });
    const list = await response.json();
    return list.find((p) => p.userId === host.id)?.pose;
  }, { timeout: 30_000 }).toBe('sit');

  expect(errors).toEqual([]);
});
