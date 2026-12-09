import { test, expect, Page } from '@playwright/test';
import { KNOWN_ARTICLE_COLLECTION_ID, KNOWN_ARTICLE_UNIT_ID } from '../pages/PublicationsPage';

// Chronicles analytics events (src/helpers/clientChronicles.js).
// Requests to the chronicles backend are intercepted and never reach it.
// Delivery on unload (pagehide + keepalive) is covered by src/helpers/__tests__/clientChronicles.test.js:
// Playwright aborts intercepted requests when the page goes away.

type Append = {
  client_event_type: string; client_flow_type: string; data: Record<string, any>; keycloak_id?: string; client_id?: string
};

const captureAppends = async (page: Page) => {
  const appends: Append[] = [];
  await page.context().route('**/appends', async route => {
    const body = route.request().postDataJSON();
    for (const { append } of body?.append_requests ?? []) appends.push(append);
    // the real backend answers with CORS *
    await route.fulfill({
      status: 200, contentType: 'application/json', body: '{}',
      headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' },
    });
  });
  return appends;
};

// Appends are flushed every 60s; jump the clock instead of waiting.
const flush = async (page: Page) => {
  await page.clock.runFor(61_000);
  await page.waitForTimeout(500);
};

const ofType = (appends: Append[], type: string) => appends.filter(a => a.client_event_type === type);

const open = async (page: Page, path: string) => {
  await page.goto(path);
  await page.waitForSelector('.layout');
  // local dev reloads once to ?authorised=true (Keycloak adapter)
  await page.waitForLoadState('load');
  await page.waitForTimeout(3000);
};

test.describe('Chronicles events', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install();
  });

  test('unit page sends unit-page-enter with unit_uid', async ({ page }) => {
    const appends = await captureAppends(page);
    await open(page, `publications/articles/cu/${KNOWN_ARTICLE_UNIT_ID}`);
    await flush(page);

    const enters = ofType(appends, 'unit-page-enter');
    expect(enters.length).toBeGreaterThan(0);
    expect(enters.at(-1)!.data.unit_uid).toBe(KNOWN_ARTICLE_UNIT_ID);
  });

  test('collection page sends collection-page-enter with collection_uid', async ({ page }) => {
    const appends = await captureAppends(page);
    await open(page, `publications/articles/c/${KNOWN_ARTICLE_COLLECTION_ID}`);
    await flush(page);

    const enters = ofType(appends, 'collection-page-enter');
    expect(enters.length).toBeGreaterThan(0);
    expect(enters.at(-1)!.data.collection_uid).toBe(KNOWN_ARTICLE_COLLECTION_ID);
  });

  test('changing only the query string does not send page leave/enter', async ({ page }) => {
    const appends = await captureAppends(page);
    await open(page, 'sources');
    await flush(page);
    const enterBefore = ofType(appends, 'page-enter').length;
    const leaveBefore = ofType(appends, 'page-leave').length;

    // same pathname, new query
    await page.evaluate(() => {
      const url = new URL(window.location.href);
      url.searchParams.set('e2e', '1');
      window.history.pushState({}, '', url);
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await flush(page);

    expect(ofType(appends, 'page-leave')).toHaveLength(leaveBefore);
    expect(ofType(appends, 'page-enter')).toHaveLength(enterBefore);
  });

  test('anonymous user is sent as client_id', async ({ page }) => {
    const appends = await captureAppends(page);
    await open(page, 'sources');
    await flush(page);

    expect(appends.length).toBeGreaterThan(0);
    for (const a of appends) {
      expect(a.keycloak_id).toBeUndefined();
      expect(a.client_id).toMatch(/^local:/);
    }
  });

  test('switching a unit materials tab sends tab-select', async ({ page }) => {
    const appends = await captureAppends(page);
    await open(page, 'lessons/daily/latest');
    await flush(page);
    const pageEvents = () => appends.filter(a => /page-(enter|leave)$/.test(a.client_event_type)).length;
    const before = pageEvents();

    const tab = page.locator('.unit-materials .tab-downloads');
    await tab.scrollIntoViewIfNeeded();
    await tab.click();
    await flush(page);

    const selects = ofType(appends, 'tab-select');
    expect(selects).toHaveLength(1);
    expect(selects[0].data.tab).toBe('downloads');
    expect(selects[0].data.unit_uid).toMatch(/^[a-zA-Z0-9]{8}$/);
    // daily/latest redirects to the unit page
    expect(selects[0].client_flow_type).toBe('unit-page-enter');
    // the tab changes only the query string: no new page events
    expect(pageEvents()).toBe(before);
  });
});
