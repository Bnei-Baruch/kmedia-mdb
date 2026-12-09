import { test, expect, Page, TestInfo } from '@playwright/test';
import { BOT_UA, collectPageErrors, gotoApp, reloadApp, waitHydrated } from '../helpers/app';

// a cold page load (Keycloak round trip + SSR + hydration) under parallel workers can take most of the default 30s
test.describe.configure({ timeout: 60_000 });

// Functional tests of the text page (WithText) on a source: /sources/<uid>.
// Priorities follow real usage (archive-analytics, findings F9): the source text is read
// during the morning lesson, people land on it directly by link, 17% of links point to a quote.

const SOURCE_ID = 'hFeGidcS'; // Shamati 1. There Is None Else Besides Him
const NEXT_SOURCE_ID = '5zOm2XGW'; // Shamati 2. Shechina in Exile
// A quote link as the site builds it (select text → copy link)
const QUOTE = {
  srchstart: 'Then he comes to the:$:2340',
  srchend  : 'were all from the Creator:$:2343',
};

const text = (page: Page) => page.locator('#roodNodeOfShareText');
const firstParagraph = (page: Page) => text(page).locator('p').filter({ hasText: /\w{3}/ }).first();
const toolbarBtn = (page: Page, icon: string | RegExp) =>
  page.locator('.text_toolbar__buttons .material-symbols-outlined', { hasText: icon }).first();

// Assertions use the English text: the paths are explicit, and the -he projects run only the RTL test.
const openSource = async (page: Page, id = SOURCE_ID, query = '') => {
  await gotoApp(page, `/en/sources/${id}${query}`);
  await text(page).locator('p').first().waitFor();
  await waitHydrated(page, '.text_toolbar__buttons > *');
};

// The text HTML is re-rendered when notes and labels arrive; that drops a selection made earlier.
const waitTextStable = (page: Page, quietMs = 1000) => page.evaluate(ms => new Promise<void>(resolve => {
  const root = document.getElementById('roodNodeOfShareText')!;
  let timer = setTimeout(done, ms);
  const observer = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(done, ms);
  });
  function done() {
    observer.disconnect();
    resolve();
  }
  observer.observe(root, { childList: true, subtree: true, characterData: true });
}), quietMs);

// English content; Hebrew is covered by the RTL test
const skipHebrewProjects = ({}, testInfo: TestInfo) => {
  test.skip(testInfo.project.name.endsWith('-he'), 'English content');
};

const openSettings = async (page: Page) => {
  await toolbarBtn(page, 'text_fields').click();
  const panel = page.locator('[id^="headlessui-popover-panel"]');
  await panel.waitFor();
  return panel;
};

test.describe('WithText — Hebrew', () => {
  test('Hebrew UI shows the text right-to-left', async ({ page }) => {
    await gotoApp(page, `/he/sources/${SOURCE_ID}`);
    const article = text(page).locator('xpath=ancestor::article');
    await expect(article).toHaveAttribute('dir', 'rtl');
    await expect(article).toHaveAttribute('lang', 'he');
  });
});

test.describe('WithText — opening a source', () => {
  test.beforeEach(skipHebrewProjects);

  test('cold open renders the text on the server and in the browser', async ({ page, request }) => {
    // crawlers get the full SSR page; browsers get it after the Keycloak round trip
    const res = await request.get(`/en/sources/${SOURCE_ID}`, { headers: { 'User-Agent': BOT_UA } });
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain('id="roodNodeOfShareText"');
    expect(html).toMatch(/<article[^>]*lang="en"/);

    const errors = collectPageErrors(page);
    await openSource(page);
    await expect(page.locator('h1').first()).toContainText('There Is None Else Besides Him');
    await expect(page).toHaveTitle(/There Is None Else Besides Him/);
    expect(errors).toEqual([]);
  });

  test('quote link highlights the quote and scrolls it into view', async ({ page }) => {
    const query = `?srchstart=${encodeURIComponent(QUOTE.srchstart)}&srchend=${encodeURIComponent(QUOTE.srchend)}`;
    await openSource(page, SOURCE_ID, query);

    const quote = page.locator('#__scrollSearchToHere__');
    await expect(quote).toContainText('Then he comes to the decision');
    await expect(quote).toBeInViewport();
  });

  test('selecting text and copying the link gives a working quote link', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'clipboard permissions are chromium-only');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openSource(page);

    // the OS clipboard is shared between test contexts
    await page.evaluate(() => navigator.clipboard.writeText(''));

    await waitTextStable(page);
    // select a paragraph the way a reader does
    const paragraph = text(page).locator('p').filter({ hasText: 'Then he comes to the decision' });
    await paragraph.click({ clickCount: 3 });
    const selected = (await paragraph.textContent())!.replace(/\s+/g, ' ').trim();
    // the selection is stored with a 300ms debounce
    await page.waitForTimeout(600);
    await toolbarBtn(page, /^link$/).click();

    const link = await page.evaluate(() => navigator.clipboard.readText());
    const url = new URL(link);
    expect(url.pathname).toContain(`/sources/${SOURCE_ID}`);
    expect(url.searchParams.get('srchstart')).toBeTruthy();
    expect(url.searchParams.get('srchend')).toBeTruthy();

    await gotoApp(page, link);
    await expect(page.locator('#__scrollSearchToHere__')).toContainText(selected.split(' ').slice(0, 5).join(' '));
  });
});

test.describe('WithText — table of contents', () => {
  test.beforeEach(skipHebrewProjects);

  test('opens and navigates to another chapter', async ({ page, isMobile }) => {
    test.skip(isMobile, 'desktop TOC');
    await openSource(page);

    // the toolbar button, not the one inside the (closed) TOC panel
    await page.locator('.toc_trigger:not(.toc .toc_trigger)').click();
    const toc = page.locator('.toc');
    await expect(toc.locator('.title.active')).toBeInViewport();

    await toc.locator(`#title-${NEXT_SOURCE_ID}`).click();
    await expect(page).toHaveURL(new RegExp(`/sources/${NEXT_SOURCE_ID}`));
    await expect(page.locator('h1').first()).toContainText('Shechina');
  });
});

test.describe('WithText — text settings', () => {
  test.beforeEach(skipHebrewProjects);

  test('zoom + / − changes the rendered text size', async ({ page }) => {
    await openSource(page);
    // zoom grows the paragraph wider on desktop and taller on mobile (width is the screen there): compare the area
    const width = () => firstParagraph(page).evaluate(el => { const r = el.getBoundingClientRect(); return Math.round(r.width * r.height); });
    const before = await width();

    const panel = await openSettings(page);
    await panel.locator('button', { hasText: 'add' }).click();
    await expect.poll(width).toBeGreaterThan(before);

    await panel.locator('button', { hasText: 'remove' }).click();
    await panel.locator('button', { hasText: 'remove' }).click();
    await expect.poll(width).toBeLessThan(before);
  });

  test('theme changes the background and is kept after reload', async ({ page }) => {
    await openSource(page);
    const layout = page.locator('.text_layout');
    const bg = () => layout.evaluate(el => getComputedStyle(el).backgroundColor);
    const light = await bg();

    const panel = await openSettings(page);
    await panel.locator('.text__theme-btn_dark').click();
    await expect(layout).toHaveClass(/is-dark/);
    const dark = await bg();
    expect(dark).not.toBe(light);

    await panel.locator('.text__theme-btn_sepia').click();
    await expect(layout).toHaveClass(/is-sepia/);
    expect(await bg()).not.toBe(dark);

    await reloadApp(page);
    await firstParagraph(page).waitFor();
    await waitHydrated(page, '.text_toolbar__buttons > *');
    await expect(layout).toHaveClass(/is-sepia/);
  });

  test('font type changes the text font', async ({ page }) => {
    // Known bug (prod too): there is no CSS for .is-sans-serif, and .en_styles forces Georgia.
    test.fail();
    await openSource(page);
    const font = () => firstParagraph(page).evaluate(el => getComputedStyle(el).fontFamily);
    const serif = await font();

    const panel = await openSettings(page);
    await panel.locator('button', { hasText: /^sans-serif$/ }).click();
    await expect(page.locator('.text__content-wrapper').first()).toHaveClass(/is-sans-serif/);
    expect(await font()).not.toBe(serif);
  });
});

test.describe('WithText — search on page', () => {
  test.beforeEach(skipHebrewProjects);

  test('finds matches, moves between them and clears on close', async ({ page }) => {
    await openSource(page);
    await toolbarBtn(page, 'search').click();

    const bar = page.locator('.text__search_on_page');
    const counter = bar.locator('.text__search_on_page_counter');
    await bar.locator('input').fill('Creator');
    await expect(counter).toHaveText(/^1 \/ \d+$/);
    const total = Number((await counter.textContent())!.split('/')[1]);
    expect(total).toBeGreaterThan(2);

    await bar.locator('button', { hasText: 'keyboard_arrow_down' }).click();
    await expect(counter).toHaveText(`2 / ${total}`);
    await bar.locator('input').press('Enter');
    await expect(counter).toHaveText(`3 / ${total}`);
    await bar.locator('button', { hasText: 'keyboard_arrow_up' }).click();
    await expect(counter).toHaveText(`2 / ${total}`);

    const highlights = () => page.evaluate(() => (CSS as any).highlights?.get('found_search')?.size ?? 0);
    expect(await highlights()).toBeGreaterThan(0);

    await bar.locator('.text__search_on_page_close').click();
    await expect(bar).toHaveCount(0);
    expect(await highlights()).toBe(0);
  });
});

test.describe('WithText — reading', () => {
  test.beforeEach(skipHebrewProjects);

  test('toolbar hides while reading down and comes back on scroll up', async ({ page, isMobile }) => {
    test.skip(isMobile, 'on mobile the toolbar is at the bottom');
    await openSource(page);
    const toolbar = page.locator('.text_toolbar');
    await page.mouse.move(600, 400);

    await page.mouse.wheel(0, 3000);
    await expect(toolbar).not.toBeInViewport();

    await page.mouse.wheel(0, -300);
    await expect(toolbar).toBeInViewport();
    expect((await toolbar.boundingBox())!.y).toBeLessThan(200);
  });

  test('switching the text language changes the text', async ({ page }) => {
    await openSource(page);
    const before = await firstParagraph(page).textContent();

    await page.locator('.text__language_popup select').selectOption('ru');
    const article = text(page).locator('xpath=ancestor::article');
    await expect(article).toHaveAttribute('lang', 'ru');
    await expect(firstParagraph(page)).not.toHaveText(before!);
  });
});

test.describe('WithText — toolbar actions', () => {
  test.beforeEach(skipHebrewProjects);

  test('download gives the text file', async ({ page, isMobile }) => {
    test.skip(isMobile, 'download button is desktop-only (xl)');
    await page.setViewportSize({ width: 1440, height: 900 });
    await openSource(page);

    const download = page.waitForEvent('download');
    await toolbarBtn(page, 'download').click();
    expect((await download).suggestedFilename()).toMatch(/\.(docx?|pdf|html?)$/);
  });

  test('print calls window.print', async ({ page, isMobile }) => {
    test.skip(isMobile, 'print button is desktop-only (xl)');
    await page.setViewportSize({ width: 1440, height: 900 });
    await openSource(page);
    await page.evaluate(() => {
      (window as any).__printed = 0;
      window.print = () => { (window as any).__printed++; };
    });

    await toolbarBtn(page, 'print').click();
    expect(await page.evaluate(() => (window as any).__printed)).toBe(1);
  });

  test('anonymous user is asked to log in to save a bookmark', async ({ page, isMobile }) => {
    await openSource(page);
    if (isMobile) {
      // on mobile bookmark is in the "more" menu
      await page.locator('.text_toolbar__dropdown > div').first().click();
      await page.locator('.text_toolbar__dropdown .menu .item').first().click();
    } else {
      await toolbarBtn(page, 'bookmark').click();
    }
    const modal = page.locator('.bookmark_modal').filter({ hasText: 'Save Bookmark' });
    await expect(modal).toBeVisible();
    await expect(modal).toContainText(/sign in/i);
    await expect(modal.locator('button, a, [role=button]', { hasText: /login/i })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
  });
});
