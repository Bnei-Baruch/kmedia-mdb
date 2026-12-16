import { browser, $ } from '@wdio/globals';

export const LANGS = ['en', 'he'] as const;
export type Lang = typeof LANGS[number];

/**
 * Opens /<lang>/<path> and waits until the app is ready (window.__appReady, set in app-client.jsx).
 * Each load runs Keycloak check-sso before hydrating: it may redirect to Keycloak and back, and the
 * SSR page already has .layout before that. The url is no signal: the redirect starts only after a
 * health check and the keycloak-js chunk, which can take seconds on a phone.
 */
export const open = async (lang: Lang, path = '') => {
  await browser.url(`/${lang}/${path.replace(/^\//, '')}`);
  const { origin } = new URL(browser.options.baseUrl!);

  let href = '';
  await browser.waitUntil(async () => {
    try {
      href = await browser.getUrl();
      if (new URL(href).origin !== origin && /Invalid parameter: redirect_uri/i.test(await browser.getPageSource())) {
        throw new Error(`Keycloak rejects ${origin} as a redirect_uri of its client: see "Local server" in e2e/ios/README.md`);
      }

      if (new URL(href).origin !== origin) return false;
      // Builds without __appReady (deployed before it): hydrateRoot, which runs after initKC, marks #root.
      return await browser.execute(() => (window as any).__appReady === true
        || Object.keys(document.getElementById('root') || {}).some(k => k.startsWith('__reactContainer$')));
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('Keycloak rejects')) throw err;
      // The page is navigating away (the Keycloak redirect): ask again.
      return false;
    }
  }, { timeout: 30_000, interval: 250, timeoutMsg: `the app did not get ready: ${href}` });

  await $('.layout').waitForExist();
};

// Width of content that sticks out of the layout viewport (0 = no horizontal scroll).
// clientWidth, not innerWidth: Safari may zoom out to fit wide content, and innerWidth then grows with it.
export const horizontalOverflow = () =>
  browser.execute(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
