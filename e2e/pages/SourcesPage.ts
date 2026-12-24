import { Page } from '@playwright/test';
import { BasePage } from './BasePage';

// A known Baal HaSulam source that exists in production data
export const KNOWN_SOURCE_ID = 'hFeGidcS';

export class SourcesPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  async gotoHomepage() {
    await super.goto('/sources');
  }

  async gotoSource(id: string = KNOWN_SOURCE_ID) {
    await super.goto(`/sources/${id}`);
  }

  // Sources homepage selectors
  get sectionHeader() {
    return this.page.locator('.section-header');
  }

  get sectionTitle() {
    return this.page.locator('.section-header__title');
  }

  get authorsTable() {
    return this.page.getByTestId('sources-index');
  }

  get authorRows() {
    return this.page.getByTestId('sources-index').locator('.author');
  }

  get authorSourceLinks() {
    return this.page.getByTestId('sources-index').locator('a[href*="/sources/"]');
  }

  // Source route selectors
  get textLayout() {
    return this.page.locator('.text_layout');
  }

  get textToolbar() {
    return this.page.locator('.text_toolbar');
  }

  get tocTrigger() {
    // desktop: the toolbar button (the closed TOC drawer, moved off screen, has its own .toc_trigger);
    // phones: "Content" in the toolbar at the bottom
    return this.page.locator('.toc_trigger:not(.toc *)').or(
      this.page.locator('.text_toolbar .button').filter({ has: this.page.locator('.material-symbols-outlined', { hasText: /^view_list$/ }) })
    ).first();
  }

  get tocScroll() {
    return this.page.locator('.toc_scroll');
  }

  // the readable text column (at most 700px); .text_layout spans the content area
  get textColumn() {
    return this.page.locator('.font_settings.text__content');
  }

  get breadcrumb() {
    return this.page.locator('.text_toolbar__breadcrumb');
  }
}
