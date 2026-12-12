import { browser, $ } from '@wdio/globals';

export const LANGS = ['en', 'he'] as const;
export type Lang = typeof LANGS[number];

/**
 * Opens /<lang>/<path> and waits for the app layout.
 * Locally the Keycloak adapter reloads the page once (adds ?authorised=true),
 * so wait for that reload too before touching the DOM.
 */
export const open = async (lang: Lang, path = '') => {
  await browser.url(`/${lang}/${path.replace(/^\//, '')}`);
  await $('.layout').waitForExist();
  if (!(await browser.getUrl()).includes('authorised')) {
    await browser.pause(2_000);
    await $('.layout').waitForExist();
  }
};

// Width of content that sticks out of the viewport (0 = no horizontal scroll).
export const horizontalOverflow = () =>
  browser.execute(() => document.documentElement.scrollWidth - window.innerWidth);
