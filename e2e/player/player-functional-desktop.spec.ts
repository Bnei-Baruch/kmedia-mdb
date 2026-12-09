import { test, expect, Page, TestInfo } from '@playwright/test';
import { BOT_UA } from '../helpers/app';
import { NEXT_UNIT, UNIT, openUnit, play, playerState, position, state } from '../helpers/player';

// a cold page load (Keycloak round trip + SSR + hydration) under parallel workers can take most of the default 30s
test.describe.configure({ timeout: 60_000 });

// Functional tests of the unit page with the player (WithPlayer).
// Priorities follow real usage (archive-analytics, findings F10): today's lesson in recording,
// 65% mobile, 60% listen to the translator's track, 28% go on to the next part, 5–10% open a fragment link,
// tabs per week: transcription > downloads > sources.

// English content and an English default track; the -he projects would start on Hebrew.
const skipHebrewProjects = ({}, testInfo: TestInfo) => {
  test.skip(testInfo.project.name.endsWith('-he'), 'English content');
};

const openSettings = async (page: Page) => {
  await page.locator('.controls__settings', { hasText: 'settings' }).click({ force: true });
  await expect(page.locator('.player > div')).toHaveClass(/is-settings/);
};

const openShare = async (page: Page) => {
  await page.locator('.controls__settings', { hasText: 'share' }).click({ force: true });
  await expect(page.locator('.sharing')).toBeVisible();
};

test.describe('Player — playback', () => {
  test.beforeEach(skipHebrewProjects);

  test('play moves the timecode, pause stops it', async ({ page }) => {
    await openUnit(page);
    const timecode = page.locator('.controls__timecode .current-timecode');

    await play(page);
    await expect(timecode).not.toHaveText('0:00');

    await page.locator('.controls__play').click({ force: true });
    await expect.poll(() => state(page)).toBe('paused');
    const paused = await position(page);
    await page.waitForTimeout(1500);
    expect(await position(page)).toBeCloseTo(paused, 0);
  });

  test('forward / rewind buttons move the position', async ({ page }) => {
    await openUnit(page);
    await play(page);

    const before = await position(page);
    await page.locator('.controls__forward').click({ force: true });
    await expect.poll(() => position(page)).toBeGreaterThan(before + 3);

    const forwarded = await position(page);
    await page.locator('.controls__rewind').click({ force: true });
    await expect.poll(() => position(page)).toBeLessThan(forwarded - 3);
  });

  test('click on the progress bar seeks', async ({ page }) => {
    await openUnit(page);
    await play(page);

    const bar = (await page.locator('.controls__progress .slider__wrapper').boundingBox())!;
    await page.mouse.click(bar.x + bar.width / 2, bar.y + bar.height / 2);

    const { duration } = await playerState(page);
    await expect.poll(() => position(page)).toBeGreaterThan(duration * 0.45);
    expect(await position(page)).toBeLessThan(duration * 0.55);
  });

  test('speed setting changes the playback rate', async ({ page }) => {
    await openUnit(page);
    await play(page);
    await openSettings(page);

    await page.locator('.settings__option', { hasText: '1.5x' }).click({ force: true });
    await expect(page.locator('.settings__option.active', { hasText: '1.5x' })).toBeVisible();
    await expect.poll(async () => (await playerState(page)).rate).toBe(1.5);
    await expect.poll(() => page.evaluate(() => document.querySelector('video')?.playbackRate)).toBe(1.5);
  });
});

test.describe('Player — language and media type', () => {
  test.beforeEach(skipHebrewProjects);

  test('switching the language switches the audio track', async ({ page }) => {
    await openUnit(page);
    await play(page);
    expect((await playerState(page)).audioTrack).toBe('en');

    await openSettings(page);
    await page.locator('.controls__language select').selectOption('ru');
    await expect.poll(async () => (await playerState(page)).audioTrack).toBe('ru');
    await expect.poll(() => state(page)).toBe('playing');
  });

  test('audio ↔ video switches the source and the URL', async ({ page }) => {
    await openUnit(page);
    await play(page);
    const mode = page.locator('.player > div');
    await expect(mode).toHaveClass(/is-video/);

    await openSettings(page);
    await page.locator('.settings__option', { hasText: 'Audio' }).click({ force: true });
    await expect(page).toHaveURL(/mediaType=audio/);
    await expect(mode).not.toHaveClass(/is-video/);
    await expect.poll(async () => (await playerState(page)).file).toContain('no_video=true');

    await openSettings(page);
    await page.locator('.settings__option', { hasText: 'Video' }).click({ force: true });
    await expect(page).toHaveURL(/mediaType=video/);
    await expect(mode).toHaveClass(/is-video/);
  });
});

test.describe('Player — fragments', () => {
  test.beforeEach(skipHebrewProjects);

  test('fragment link starts at sstart and shows the slice', async ({ page }) => {
    await openUnit(page, '?sstart=10m0s&send=11m0s');

    await expect.poll(() => position(page), { timeout: 20_000 }).toBeGreaterThan(595);
    expect(await position(page)).toBeLessThan(615);
    await expect(page.locator('.controls__progress .slider__slice')).toBeAttached();
  });

  test('share panel builds a fragment link, reset clears it', async ({ page }) => {
    await openUnit(page);
    await play(page);
    const bar = (await page.locator('.controls__progress .slider__wrapper').boundingBox())!;
    await page.mouse.click(bar.x + bar.width * 0.3, bar.y + bar.height / 2);
    await expect.poll(() => position(page)).toBeGreaterThan(60);
    await page.locator('.controls__play').click({ force: true });

    await openShare(page);
    const sharing = page.locator('.sharing');
    const shareUrl = () => sharing.locator('.sharing__url input').inputValue();

    await sharing.getByRole('button', { name: /start/i }).click();
    await expect.poll(shareUrl).toMatch(/[?&]sstart=/);

    await sharing.getByRole('button', { name: /reset/i }).click();
    await expect.poll(shareUrl).not.toMatch(/[?&]sstart=/);
  });
});

test.describe('Player — playlist', () => {
  test.beforeEach(skipHebrewProjects);

  test('next button opens the next part and keeps playing', async ({ page }) => {
    await openUnit(page);
    await play(page);

    await page.locator('.controls__next a').click({ force: true });
    await expect(page).toHaveURL(new RegExp(`/cu/${NEXT_UNIT}`));
    await expect.poll(() => state(page), { timeout: 20_000 }).toBe('playing');
  });

  test('the chosen language is kept for the next part', async ({ page }) => {
    await openUnit(page);
    await play(page);
    await openSettings(page);
    await page.locator('.controls__language select').selectOption('ru');
    await expect.poll(async () => (await playerState(page)).audioTrack).toBe('ru');
    // close settings: the controls bar is hidden while they are open
    await page.locator('.controls__settings', { hasText: 'settings' }).click({ force: true });
    await expect(page.locator('.player > div')).not.toHaveClass(/is-settings/);

    await page.locator('.controls__next a').click({ force: true });
    await expect(page).toHaveURL(new RegExp(`/cu/${NEXT_UNIT}`));
    await expect.poll(() => state(page), { timeout: 20_000 }).toBe('playing');
    expect((await playerState(page)).audioTrack).toBe('ru');
  });
});

test.describe('Player — materials', () => {
  test.beforeEach(skipHebrewProjects);

  const tab = (page: Page, name: string) => page.locator(`nav.tabs a.tab-${name}`);
  const materials = (page: Page) => page.locator('.unit-materials');

  test('transcription tab shows the lesson text', async ({ page }) => {
    await openUnit(page);
    await tab(page, 'transcription').click();
    await expect(page).toHaveURL(/activeTab=transcription/);
    await expect(materials(page).locator('#roodNodeOfShareText p').first()).toBeVisible();
    expect((await materials(page).locator('#roodNodeOfShareText').textContent())!.length).toBeGreaterThan(500);
  });

  test('sources tab shows the source text', async ({ page }) => {
    await openUnit(page);
    await tab(page, 'sources').click();
    await expect(page).toHaveURL(/activeTab=sources/);
    await expect(tab(page, 'sources')).toHaveClass(/active/);
    await expect(materials(page).locator('#roodNodeOfShareText p').first()).toBeVisible();
  });

  test('downloads tab lists working file links', async ({ page, request }) => {
    await openUnit(page);
    await tab(page, 'downloads').click();
    const links = materials(page).locator('a[href*="cdn"]');
    await expect(links.first()).toBeVisible();

    const hrefs = (await links.evaluateAll(as => as.map(a => (a as HTMLAnchorElement).href))).slice(0, 2);
    // the CDN does not answer HEAD; ask for the first byte only
    for (const href of hrefs) {
      const res = await request.get(href, { headers: { Range: 'bytes=0-0' } });
      expect(res.status(), href).toBeLessThan(400);
    }
  });

  test('activeTab in the URL opens that tab', async ({ page }) => {
    await openUnit(page, '?activeTab=downloads');
    await expect(tab(page, 'downloads')).toHaveClass(/active/);
    await expect(materials(page).locator('a[href*="cdn"]').first()).toBeVisible();
  });
});

test.describe('Player — navigation', () => {
  test.beforeEach(skipHebrewProjects);

  // The picked day must not shift with the time zone: east of UTC (Israel) local midnight is the previous day in UTC.
  for (const timezoneId of ['Asia/Jerusalem', 'America/New_York']) {
    test.describe(timezoneId, () => {
      test.use({ timezoneId });

      test('lesson date picker opens the lesson of the chosen date', async ({ page, isMobile }) => {
        test.skip(isMobile, 'mobile uses the native date input');
        await openUnit(page);
        await page.locator('.dateButton').click();
        // the calendar opens on the month of the current lesson (January 2026)
        await page.locator('[data-day="2026-01-06"] button').click();

        await expect(page).not.toHaveURL(new RegExp(`/cu/${UNIT}`));
        await expect(page.locator('.avbox__playlist-header h2')).toContainText('Jan 6, 2026');
      });
    });
  }

  test('back / forward between tabs restores the tab', async ({ page }) => {
    // Known bug (prod too): TabsMenu keeps the tab in state and ignores ?activeTab changes from history.
    test.fail();
    await openUnit(page);
    const tab = (name: string) => page.locator(`nav.tabs a.tab-${name}`);
    await tab('sources').click();
    await expect(tab('sources')).toHaveClass(/active/);
    await tab('downloads').click();
    await expect(tab('downloads')).toHaveClass(/active/);

    await page.goBack();
    await expect(page).toHaveURL(/activeTab=sources/);
    await expect(tab('sources')).toHaveClass(/active/);
    await page.goForward();
    await expect(tab('downloads')).toHaveClass(/active/);
  });
});

test.describe('Player — anonymous user', () => {
  test.beforeEach(skipHebrewProjects);

  test('save to playlist asks to log in', async ({ page }) => {
    await openUnit(page);
    await page.locator('.my_playlist_add').click();
    await expect(page.getByRole('dialog')).toContainText(/sign in/i);
  });
});

test.describe('Player — SEO', () => {
  test.beforeEach(skipHebrewProjects);

  test('crawlers get title, description and og tags of the unit', async ({ request }) => {
    const res = await request.get(`/en/lessons/cu/${UNIT}`, { headers: { 'User-Agent': BOT_UA } });
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toMatch(/<title[^>]*>[^<]*Agenda of the Assembly/);
    expect(html).toMatch(/<meta[^>]+property="og:title"[^>]+content="[^"]*Agenda of the Assembly/);
    expect(html).toMatch(/<meta[^>]+property="og:image"[^>]+content="https?:\/\//);
    expect(html).toMatch(/<link[^>]+rel="canonical"/);
  });
});
