import { createSlice } from '@reduxjs/toolkit';

import { knownFallbackImages } from '../../helpers/images';
import logger from '../../logger/logger.js';

const NAMESPACE = 'fetchImage';

const imageSlice = createSlice({
  name        : 'image',
  initialState: { bySrc: {} },

  reducers: {
    fetch       : {
      prepare: (src, fallbacks) => ({ payload: { src, fallbacks } }),
      reducer: (state, { payload: { src, fallbacks = ['default'] } }) => {
        state.bySrc[src] ||= {};
        state.bySrc[src].fallbacks = fallbacks;
        state.bySrc[src].err       = null;
      }
    },
    fetchSuccess: (state, { payload: { src, img } }) => {
      state.bySrc[src] ||= {};
      state.bySrc[src] = { wip: false, err: null, src: img };
    },
    fetchFailure: (state, { payload: { src, err } }) => {
      state.bySrc[src] ||= {};
      state.bySrc[src] = { wip: false, err, src: state.bySrc[src].fallbacks[0] };
    },

    startWIP: (state, { payload: src }) => {
      state.bySrc[src] ||= {};
      state.bySrc[src].wip = true;
    }
  },

  selectors: {
    getBySrc: (state, src) => state.bySrc[src] || { wip: false, err: null, src: null }
  }
});

export default imageSlice.reducer;

export const { actions } = imageSlice;

export const types = Object.fromEntries(new Map(
  Object.values(imageSlice.actions).map(a => [a.type, a.type])
));

export const selectors = imageSlice.getSelectors();


// Resolves with src once the browser loaded it, rejects if it can't.
const tryLoad = src => new Promise((resolve, reject) => {
  const image   = new window.Image();
  image.onerror = err => reject({ err });
  image.onload  = () => resolve(src);
  image.src     = src;
});

/**
 * Loads src, else the first of fallbacks that loads; a known fallback image
 * (a name, drawn by the app) needs no loading. Once per src: the result is
 * kept by src for every image that shows it.
 */
export const loadImage = (src, fallbacks) => async (dispatch, getState) => {
  const d = selectors.getBySrc(getState().fetchImage, src);
  if (d?.src || d?.wip || d?.err) return;

  dispatch(actions.fetch(src, fallbacks));
  dispatch(actions.startWIP(src));

  for (const candidate of [src, ...(fallbacks || [])]) {
    if (knownFallbackImages.includes(candidate)) {
      dispatch(actions.fetchSuccess({ src, img: candidate }));
      return;
    }

    try {
      // One at a time: a later candidate is only a fallback.
      // eslint-disable-next-line no-await-in-loop
      dispatch(actions.fetchSuccess({ src, img: await tryLoad(candidate) }));
      return;
    } catch {
      // A missing image is expected here: the next fallback takes its place.
      logger.debug(NAMESPACE, 'image not loaded, trying the next fallback', candidate);
    }
  }

  logger.warn(NAMESPACE, 'no image or fallback loaded', src);
  dispatch(actions.fetchFailure({ src, err: 'cant load image' }));
};
