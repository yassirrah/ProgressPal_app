import { test, expect } from '@playwright/test';
import { createUser, loginViaUi, startSession, trackPageErrors } from './helpers';

test('signing out stops push messages to this browser', async ({ page }) => {
  // Headless browsers have no push service, so stand in for the browser's subscription.
  await page.addInitScript(() => {
    navigator.serviceWorker.getRegistration = async () => ({
      pushManager: {
        getSubscription: async () => ({
          unsubscribe: async () => { sessionStorage.setItem('unsubscribed', 'yes'); return true; },
        }),
      },
    });
  });
  const user = await createUser('pushout');
  await loginViaUi(page, user);
  await page.evaluate(() => sessionStorage.removeItem('unsubscribed'));

  await page.getByRole('button', { name: user.username }).click();
  await page.getByRole('menuitem', { name: /log ?out|sign ?out/i }).or(page.getByRole('button', { name: /log ?out|sign ?out/i })).click();

  await expect(page).toHaveURL(/\/login/);
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem('unsubscribed'))).toBe('yes');
});

test('the focus break nudge works where pages cannot create notifications', async ({ page }) => {
  const errors = trackPageErrors(page);
  // Android Chrome: permission is granted, but the constructor throws.
  await page.addInitScript(() => {
    window.Notification = class {
      static permission = 'granted';

      static async requestPermission() { return 'granted'; }

      constructor() { throw new TypeError('Illegal constructor'); }
    };
    Object.defineProperty(document, 'hidden', { get: () => true });
  });
  const user = await createUser('rhythm');
  await startSession(user, 'Deep work');
  await loginViaUi(page, user);
  await page.clock.install();
  await page.goto('/');
  await page.locator('.focus-rhythm-switch input').check();
  await expect(page.locator('.focus-rhythm-timer')).toContainText('Break in');

  await page.clock.fastForward('26:00');

  await expect(page.getByText(/Take a 5 minute break/)).toBeVisible();
  await expect(page.locator('.focus-rhythm-card')).toBeVisible();
  expect(errors).toEqual([]);
});
