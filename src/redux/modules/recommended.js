import { createSlice } from '@reduxjs/toolkit';
import { actions as chronicles } from './chronicles';

// View and watching now counts (many lists show them), and the units played
// lately, which recommendations skip. The recommendations themselves are
// recommendedApi queries.
const recommendedSlice = createSlice({
  name        : 'recommended',
  initialState: {
    skipUids   : [],
    views      : {},
    watchingNow: {}
  },

  reducers     : {
    playerPlayWithUid: (state, { payload }) => {
      if (payload && !state.skipUids.includes(payload)) {
        state.skipUids.push(payload);
      }
    },

    receiveViews      : (state, { payload }) => void (state.views = { ...state.views, ...payload }),
    receiveWatchingNow: (state, { payload }) => void (state.watchingNow = { ...state.watchingNow, ...payload })
  },
  extraReducers: builder => {
    builder.addCase(chronicles.userInactive, state => void (state.skipUids.length = 0));
  },

  selectors: {
    getSkipUids       : state => state.skipUids,
    getViews          : (state, uid) => (state.views[uid] || -1),
    getManyViews      : (state, uids) => uids?.map(uid => (state.views[uid] || -1)),
    getWatchingNow    : (state, uid) => (state.watchingNow[uid] || -1),
    getManyWatchingNow: (state, uids) => uids?.map(uid => (state.watchingNow[uid] || -1))
  }
});

export default recommendedSlice.reducer;

export const { actions } = recommendedSlice;

export const selectors = recommendedSlice.getSelectors();

/** The player started playing: recommendations from now on skip its unit. */
export const skipPlayedUnit = () => (dispatch, getState) => dispatch(actions.playerPlayWithUid(getState().playlist?.info?.cuId));
