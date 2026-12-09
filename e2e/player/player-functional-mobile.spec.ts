import { test, expect, TestInfo } from '@playwright/test';
import { NEXT_UNIT, openUnit, play, playButton, position, state } from '../helpers/player';

// a cold page load (Keycloak round trip + SSR + hydration) under parallel workers can take most of the default 30s
test.describe.configure({ timeout: 60_000 });

// Today's lesson in recording is watched on a phone in 65% of views (archive-analytics, F10).
// Runs in the mobile-* projects only (iPhone UA: the site picks the mobile layout by User-Agent).

const skipHebrewProjects = ({}, testInfo: TestInfo) => {
  test.skip(testInfo.project.name.endsWith('-he'), 'English content');
};

test.describe('Player mobile — playback', () => {
  test.beforeEach(skipHebrewProjects);

  test('play moves the time, pause stops it', async ({ page }) => {
    await openUnit(page);
    await expect(page.locator('.player > div')).toHaveClass(/is-mobile/);

    await play(page);
    await playButton(page).click({ force: true });
    await expect.poll(() => state(page)).toBe('paused');
    const paused = await position(page);
    await page.waitForTimeout(1500);
    expect(await position(page)).toBeCloseTo(paused, 0);
  });

  test('tap on the player shows the controls', async ({ page }) => {
    await openUnit(page);
    await play(page);
    const controls = page.locator('.player > div');
    // controls hide by themselves while playing
    await expect(controls).not.toHaveClass(/is-active/, { timeout: 10_000 });

    await page.locator('.player').tap();
    await expect(controls).toHaveClass(/is-active/);
    await expect(page.locator('.controls__bar').first()).toBeVisible();
  });

  test('fragment link starts at sstart', async ({ page }) => {
    await openUnit(page, '?sstart=10m0s&send=11m0s');
    await expect.poll(() => position(page), { timeout: 20_000 }).toBeGreaterThan(595);
    expect(await position(page)).toBeLessThan(620);
  });

  test('playlist tab opens the next part', async ({ page }) => {
    await openUnit(page);
    // on mobile the playlist is the first materials tab
    await page.locator('nav.tabs a.tab-playlist').click();
    await page.locator(`.unit-materials a[href*="/cu/${NEXT_UNIT}"]`).first().click();
    await expect(page).toHaveURL(new RegExp(`/cu/${NEXT_UNIT}`));
  });
});
