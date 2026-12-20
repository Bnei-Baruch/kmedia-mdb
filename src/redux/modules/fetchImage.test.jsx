import { createMemoryHistory } from 'history';

import { createStore } from '../createStore';
import { loadImage } from './fetchImage';

// A browser Image that loads only the urls in `loads`.
const fakeImages = loads => {
  const asked = [];
  const original = window.Image;
  window.Image = function () {
    const image = {};
    Object.defineProperty(image, 'src', {
      set(src) {
        asked.push(src);
        setTimeout(() => (loads.includes(src) ? image.onload() : image.onerror(new Error(src))), 0);
      }
    });
    return image;
  };

  return { asked, restore: () => (window.Image = original) };
};

const bySrc = (store, src) => store.getState().fetchImage.bySrc[src];

describe('loadImage', () => {
  let images;
  afterEach(() => images.restore());

  it('keeps src when it loads', async () => {
    images = fakeImages(['a.jpg']);
    const store = createStore(undefined, createMemoryHistory());

    await store.dispatch(loadImage('a.jpg', ['default']));

    expect(bySrc(store, 'a.jpg')).toEqual({ wip: false, err: null, src: 'a.jpg' });
  });

  it('tries the fallbacks in order; a known fallback needs no loading', async () => {
    images = fakeImages(['b.jpg']);
    const store = createStore(undefined, createMemoryHistory());

    await store.dispatch(loadImage('a.jpg', ['x.jpg', 'b.jpg', 'c.jpg']));
    await store.dispatch(loadImage('d.jpg', ['lessons', 'b.jpg']));

    expect(bySrc(store, 'a.jpg').src).toBe('b.jpg');
    expect(bySrc(store, 'd.jpg').src).toBe('lessons');
    expect(images.asked).toEqual(['a.jpg', 'x.jpg', 'b.jpg', 'd.jpg']);
  });

  it('fails to the first fallback when nothing loads', async () => {
    images = fakeImages([]);
    const store = createStore(undefined, createMemoryHistory());

    await store.dispatch(loadImage('a.jpg', ['x.jpg']));

    expect(bySrc(store, 'a.jpg')).toEqual({ wip: false, err: 'cant load image', src: 'x.jpg' });
  });

  // Every missing thumbnail logged an error in the console, also in production.
  it('a missing image is not a console error or warning', async () => {
    images = fakeImages(['b.jpg']);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warn  = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = createStore(undefined, createMemoryHistory());

    await store.dispatch(loadImage('a.jpg', ['x.jpg', 'b.jpg']));
    await store.dispatch(loadImage('c.jpg', ['y.jpg']));

    expect(bySrc(store, 'a.jpg').src).toBe('b.jpg');
    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    error.mockRestore();
    warn.mockRestore();
  });

  it('loads a src once for every image that shows it', async () => {
    images = fakeImages(['a.jpg']);
    const store = createStore(undefined, createMemoryHistory());

    await Promise.all([store.dispatch(loadImage('a.jpg', [])), store.dispatch(loadImage('a.jpg', []))]);
    await store.dispatch(loadImage('a.jpg', []));

    expect(images.asked).toEqual(['a.jpg']);
  });
});
