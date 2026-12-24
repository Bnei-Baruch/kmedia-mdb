import { Page } from '@playwright/test';

export class BasePage {
  constructor(protected page: Page) {}

  // baseURL in playwright.config.ts already includes the language prefix (/en or /he)
  async goto(path: string) {
    await this.page.goto(path.replace(/^\//, ''));
    await this.page.waitForSelector('.layout');
  }

  get header() {
    // The site header (logo, search, language, login); the page has no <header> element.
    return this.page.locator('.headroom-z-index-802');
  }

  // On phones the filters open from this button (lessons: icon and text; topics: icon only).
  get filterButton() {
    return this.page.locator('.layout__content button').filter({
      has: this.page.locator('.material-symbols-outlined', { hasText: /^filter_(alt|list)$/ }),
    }).first();
  }

  get footer() {
    // the site footer; the page has no <footer> element
    return this.page.locator('.layout__footer');
  }
}
