import { Page } from '@playwright/test';

export class BasePage {
  constructor(protected page: Page) {}

  // baseURL in playwright.config.ts already includes the language prefix (/en or /he).
  // The server page has .layout before React is in place; a tap made then is either lost or repeated later
  // (src/helpers/earlyClick.js), so wait for window.__appReady, set in app-client.jsx after hydrateRoot.
  // Builds without __appReady (deployed before it): hydrateRoot, which runs after initKC, marks #root.
  async goto(path: string) {
    await this.page.goto(path.replace(/^\//, ''));
    await this.page.waitForSelector('.layout');
    await this.page.waitForFunction(() => (window as any).__appReady === true
      || Object.keys(document.getElementById('root') || {}).some(k => k.startsWith('__reactContainer$')));
  }

  get header() {
    // The site header (logo, search, language, login); the page has no <header> element.
    return this.page.locator('.headroom-z-index-802');
  }

  // On phones the filters open from this button (lessons: icon and text; topics: icon only).
  get filterButton() {
    return this.page.locator('.layout__content button').filter({
      has: this.page.locator('.material-symbols-outlined:is([data-icon="filter_alt"], [data-icon="filter_list"])'),
    }).first();
  }

  get footer() {
    // the site footer; the page has no <footer> element
    return this.page.locator('.layout__footer');
  }
}
