import { Page } from '@playwright/test';
import { BasePage } from './BasePage';

export const MIDDLE_PART_ID = '3FAm42KT';
export const MIDDLE_PART_COLLECTION_ID = 'ZFyb288B';

export class LessonItemPage extends BasePage {
  constructor(page: Page) {
    super(page);
  }

  async goto(id: string) {
    await super.goto(`/lessons/cu/${id}`);
  }

  // The middle part of a past daily lesson: it has a part before it and one after it.
  async gotoLessonMiddlePart() {
    await super.goto(`/lessons/cu/${MIDDLE_PART_ID}?c=${MIDDLE_PART_COLLECTION_ID}`);
  }

  async gotoDailyLatest() {
    await super.goto('/lessons/daily/latest');
  }

  get playerContainer() {
    return this.page.locator('.avbox').first();
  }

  get playlistHeader() {
    return this.page.locator('.avbox').first().locator('h1, h2, h3').first();
  }

  get unitContainer() {
    return this.page.locator('#unit_container');
  }

  get materialsContainer() {
    return this.page.locator('.unit-materials');
  }

  get materialsTabs() {
    return this.page.locator('nav.tabs.no_print');
  }

  materialsTab(name: 'transcription' | 'sources' | 'sketches' | 'downloads') {
    return this.page.locator(`.tab-${name}.item`);
  }

  get sidebarItems() {
    // the column next to the player: the playlist's parts and recommendations (desktop only;
    // phones show them in an "Up next" tab)
    return this.page.locator('.avbox__aside');
  }
}
