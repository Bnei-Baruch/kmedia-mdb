import { Page, expect } from '@playwright/test';
import { gotoApp, waitHydrated } from './app';

// A stable lesson part (not "latest"): English transcription, sources, ~20 audio tracks (HLS), next part.
export const UNIT = 'Ehc0a4SJ'; // Rabash. The Agenda of the Assembly - 1, 2026-01-11
export const NEXT_UNIT = 'gomdoQka';

export type PlayerState = { state: string; position: number; duration: number; rate: number; audioTrack: string; file: string };

export const playerState = (page: Page): Promise<PlayerState> => page.evaluate(() => {
  const jw = (window as any).jwplayer?.();
  const tracks = jw?.getAudioTracks?.() ?? [];
  const track = tracks[jw?.getCurrentAudioTrack?.() ?? -1];
  const item = jw?.getPlaylistItem?.() ?? {};
  return {
    state     : jw?.getState?.() ?? '',
    position  : jw?.getPosition?.() ?? 0,
    duration  : jw?.getDuration?.() ?? 0,
    rate      : jw?.getPlaybackRate?.() ?? 1,
    audioTrack: track?.language ?? '',
    file      : item.file ?? item.sources?.[0]?.file ?? '',
  };
});

export const state = async (page: Page) => (await playerState(page)).state;
export const position = async (page: Page) => (await playerState(page)).position;

export const openUnit = async (page: Page, query = '', id = UNIT) => {
  await gotoApp(page, `/en/lessons/cu/${id}${query}`);
  await page.locator('.controls').waitFor({ state: 'attached', timeout: 30_000 });
  await waitHydrated(page, '.controls');
  await expect.poll(async () => (await playerState(page)).duration, { timeout: 20_000 }).toBeGreaterThan(0);
};

// Desktop has a play button in the bar; mobile has only the big one in the middle.
export const playButton = (page: Page) => page.locator('.controls__play').or(page.locator('.controls .controls__pause_bg')).first();

// The play button toggles, and the player may already be playing (autoplay / resumed from localStorage).
export const play = async (page: Page) => {
  await expect(async () => {
    if (await state(page) !== 'playing') {
      // hidden controls (mobile, after a few seconds) come back on a tap/click on the player
      if (!await playButton(page).isVisible()) await page.locator('.player').click();
      await playButton(page).click({ force: true });
    }
    await expect.poll(() => state(page), { timeout: 5_000 }).toBe('playing');
  }).toPass({ timeout: 20_000 });
  await expect.poll(() => position(page), { timeout: 20_000 }).toBeGreaterThan(1);
};
