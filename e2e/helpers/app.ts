import { Page } from '@playwright/test';

// An anonymous browser load is not one page load (server/renderer.js, src/pkg/ksAdapter/adapter.js):
// 1. the server sends the index-anon.html shell,
// 2. the client runs Keycloak check-sso and is redirected to accounts.kab.info and back
//    with #error=login_required (or ?code= for a logged-in user) and the `authorised` cookie,
// 3. that load is rendered by SSR and hydrated; the hash is then removed with replaceState.
// Clicking before step 3 hits a page that is about to be replaced.
const KC_RETURN = /error=login_required|[?&#]code=/;

export const waitAppReady = async (page: Page) => {
  await page.waitForURL(url => KC_RETURN.test(url.href), { timeout: 15_000 }).catch(() => {
    // no Keycloak round trip (bot, embed, Keycloak down) — the first load is the final one
  });
  await page.waitForLoadState('load');
  await page.waitForFunction(re => !new RegExp(re).test(location.href), KC_RETURN.source, { timeout: 15_000 });
};

// The SSR markup is visible before React has hydrated it: until then clicks do nothing.
// React marks hydrated DOM nodes with __reactProps$… keys.
export const waitHydrated = async (page: Page, selector: string) => {
  await page.waitForFunction(sel => {
    const el = document.querySelector(sel);
    return !!el && Object.keys(el).some(k => k.startsWith('__reactProps'));
  }, selector, { timeout: 20_000 });
};

export const gotoApp = async (page: Page, url: string) => {
  await page.goto(url);
  await waitAppReady(page);
};

export const reloadApp = async (page: Page) => {
  await page.reload();
  await waitAppReady(page);
};

// CookieYes complains about the localhost domain — not an app error
export const collectPageErrors = (page: Page) => {
  const errors: string[] = [];
  page.on('pageerror', e => {
    if (!/cookieyes/i.test(e.message)) errors.push(e.message);
  });
  return errors;
};

export const BOT_UA = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
