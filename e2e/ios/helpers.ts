import { browser, $ } from '@wdio/globals';

export const LANGS = ['en', 'he'] as const;
export type Lang = typeof LANGS[number];

// How long the url must stay the same before the page counts as settled.
const SETTLED_MS = 1_500;

/**
 * Opens /<lang>/<path> and waits until the page has settled.
 * Each load runs Keycloak check-sso (initKC): the page redirects to Keycloak and back
 * with #state=… (or #error=login_required) in the url. The first page may already
 * have .layout (SSR) when the redirect starts, so wait until the url is back on the
 * site, has no Keycloak fragment and stays the same for SETTLED_MS.
 */
export const open = async (lang: Lang, path = '') => {
  await browser.url(`/${lang}/${path.replace(/^\//, '')}`);
  const { origin } = new URL(browser.options.baseUrl!);

  let last  = '';
  let since = 0;
  await browser.waitUntil(async () => {
    const href = await browser.getUrl();
    if (href !== last) {
      last  = href;
      since = Date.now();
    }

    const { origin: at, hash } = new URL(href);
    return at === origin && !/(^|[#&])(state|error)=/.test(hash) && Date.now() - since >= SETTLED_MS;
  }, { timeout: 30_000, interval: 250, timeoutMsg: `the page did not settle after the Keycloak check: ${last}` });

  await $('.layout').waitForExist();
};

// Width of content that sticks out of the viewport (0 = no horizontal scroll).
export const horizontalOverflow = () =>
  browser.execute(() => document.documentElement.scrollWidth - window.innerWidth);
