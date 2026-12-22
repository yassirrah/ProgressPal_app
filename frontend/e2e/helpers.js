import { expect } from '@playwright/test';

export const API_URL = process.env.E2E_API_URL || 'http://localhost:8080/api';

async function api(method, path, token, body) {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${path} -> ${response.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

let counter = 0;

/** Creates a user through the API and returns credentials plus a bearer token. Usernames are unique per call. */
export async function createUser(label) {
  counter += 1;
  const suffix = `${Date.now().toString(36)}${counter}${Math.random().toString(36).slice(2, 6)}`;
  const username = `${label}_${suffix}`.slice(0, 30);
  const email = `${username}@e2e.test`;
  const password = 'Passw0rd!x';
  await api('POST', '/users', null, { username, email, password });
  const login = await api('POST', '/auth/login', null, { email, password });
  return {
    username,
    email,
    password,
    token: login.token || login.accessToken,
    id: (login.user || login).id,
  };
}

export async function befriend(requester, receiver) {
  await api('POST', `/friends/send?receiverId=${receiver.id}`, requester.token);
  await api('PATCH', `/friends/accept?requesterId=${requester.id}`, receiver.token);
}

export async function firstActivityTypeId(user) {
  const types = await api('GET', '/activity-types', user.token);
  return (types.content || types)[0].id;
}

export async function startSession(user, title, { stop = false, visibility = 'PUBLIC' } = {}) {
  const activityTypeId = await firstActivityTypeId(user);
  const session = await api('POST', '/sessions', user.token, {
    activityTypeId,
    title,
    visibility,
    goalType: 'NONE',
  });
  if (stop) await api('PATCH', `/sessions/${session.id}/stop`, user.token, {});
  return session;
}

export const addComment = (user, sessionId, content) =>
  api('POST', `/sessions/${sessionId}/comments`, user.token, { content });

export const requestToJoin = (user, sessionId) =>
  api('POST', `/sessions/${sessionId}/join-requests`, user.token, {});

/** Logs in through the local email/password form (behind a toggle when Keycloak is configured). */
export async function loginViaUi(page, user) {
  await page.goto('/login');
  const toggle = page.locator('.auth-password-toggle');
  if (await toggle.count()) await toggle.click();
  await page.fill('#login-email', user.email);
  await page.fill('#login-password', user.password);
  await page.click('button[type=submit]');
  await expect(page).not.toHaveURL(/\/login/);
}

/** Collects uncaught page errors so a test can assert the page stayed healthy. */
export function trackPageErrors(page) {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}
