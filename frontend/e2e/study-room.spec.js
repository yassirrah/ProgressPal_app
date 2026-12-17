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

test('room chat arrives over the push stream, not on the next poll', async ({ page }) => {
  const errors = trackPageErrors(page);
  const host = await createUser('host');
  const guest = await createUser('guest');
  const session = await startSession(host, 'Push block');
  const call = (user, method, path, body) => fetch(`${API_URL}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const join = await (await call(guest, 'POST', `/sessions/${session.id}/join-requests`, {})).json();
  await call(host, 'PATCH', `/sessions/${session.id}/join-requests/${join.id}`, { decision: 'ACCEPT' });

  await loginViaUi(page, host);
  await page.goto(`/sessions/${session.id}/room`);
  await expect(page.getByTestId('study-room-canvas')).toBeVisible();

  const streamed = page.waitForResponse((response) => response.url().endsWith(`/sessions/${session.id}/room/stream`));
  await page.reload();
  expect((await streamed).status()).toBe(200);

  // The fallback poll is 30s while the stream is up, so a 4s wait proves the push path.
  await call(guest, 'POST', `/sessions/${session.id}/room/messages`, { content: 'pushed hello' });
  await expect(page.locator('.session-room-chat-list')).toContainText('pushed hello', { timeout: 4000 });
  expect(errors).toEqual([]);
});

test('a friend\'s cheer shows up in the host\'s open room right away', async ({ page }) => {
  const host = await createUser('host');
  const guest = await createUser('guest');
  const session = await startSession(host, 'Cheer block');

  await loginViaUi(page, host);
  const streamed = page.waitForResponse((response) => response.url().endsWith(`/sessions/${session.id}/room/stream`));
  await page.goto(`/sessions/${session.id}/room`);
  await expect(page.getByTestId('study-room-canvas')).toBeVisible();
  await streamed;

  await fetch(`${API_URL}/sessions/${session.id}/cheer`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${guest.token}` },
  });
  await expect(page.locator('p.visually-hidden[aria-live=polite]', { hasText: 'is cheering you on' }))
    .toHaveCount(1, { timeout: 4000 });
});

test('a joiner gets a linked session, leaves it, and the host can remove them', async ({ page, browser }) => {
  const errors = trackPageErrors(page);
  const host = await createUser('host');
  const guest = await createUser('guest');
  const session = await startSession(host, 'Linked block');
  const call = (user, method, path, body) => fetch(`${API_URL}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  const join = await (await call(guest, 'POST', `/sessions/${session.id}/join-requests`, {})).json();
  await call(host, 'PATCH', `/sessions/${session.id}/join-requests/${join.id}`, { decision: 'ACCEPT' });
  const liveOf = async (user) => {
    const response = await call(user, 'GET', '/sessions/live');
    return response.status === 200 ? response.json() : null;
  };

  // The host watches the room while the guest walks in.
  await loginViaUi(page, host);
  await page.goto(`/sessions/${session.id}/room`);
  await expect(page.getByTestId('study-room-canvas')).toBeVisible();

  const guestContext = await browser.newContext();
  const guestPage = await guestContext.newPage();
  await loginViaUi(guestPage, guest);
  await guestPage.goto(`/sessions/${session.id}/room`);
  await expect(guestPage.getByTestId('study-room-canvas')).toBeVisible();

  await expect.poll(async () => (await liveOf(guest))?.title, { timeout: 30_000 }).toBe('Linked block');
  await expect(page.locator('.session-room-notice')).toContainText(`${guest.username} joined`);

  // Leaving ends the guest's own session.
  await guestPage.getByRole('button', { name: 'Leave room' }).click();
  await expect(guestPage).toHaveURL(/\/feed/);
  await expect.poll(async () => await liveOf(guest), { timeout: 30_000 }).toBeNull();

  // Back in, then removed by the host.
  await guestPage.goto(`/sessions/${session.id}/room`);
  await expect.poll(async () => (await liveOf(guest))?.title, { timeout: 30_000 }).toBe('Linked block');
  await page.getByRole('button', { name: `Remove ${guest.username}` }).click();
  await expect.poll(async () => await liveOf(guest), { timeout: 30_000 }).toBeNull();
  await expect(guestPage.getByText('You were removed from this room')).toBeVisible();

  await guestContext.close();
  expect(errors).toEqual([]);
});
