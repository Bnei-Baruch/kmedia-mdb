import { browser, $, $$, expect } from '@wdio/globals';
import { LANGS, open, horizontalOverflow } from './helpers';

for (const lang of LANGS) {
  describe(`iOS Safari — ${lang}`, () => {
    it('home: search and latest updates are shown', async () => {
      await open(lang);

      await expect($('.search-omnibox')).toBeDisplayed();
      await expect($('.homepage__thumbnails')).toBeDisplayed();
      await expect($('html')).toHaveAttribute('dir', lang === 'he' ? 'rtl' : 'ltr');
      expect(await horizontalOverflow()).toBeLessThanOrEqual(1);
    });

    it('lessons list: header and items are shown', async () => {
      await open(lang, 'lessons');

      await expect($('.section-header')).toBeDisplayed();
      await $('.media_item').waitForDisplayed();
      expect(await $$('.media_item').length).toBeGreaterThan(0);
      expect(await horizontalOverflow()).toBeLessThanOrEqual(1);
    });

    it('lesson item: mobile player is rendered', async () => {
      await open(lang, 'lessons/daily/latest');

      await expect($('.avbox')).toBeDisplayed();
      await expect($('.player')).toBeDisplayed();
      await expect($('.controls__bar')).toExist();
      // Volume control exists only in the desktop controls: its absence means
      // the real iPhone User-Agent was detected as mobile.
      await expect($('.controls__volume')).not.toExist();
      expect(await horizontalOverflow()).toBeLessThanOrEqual(1);
    });
  });
}
