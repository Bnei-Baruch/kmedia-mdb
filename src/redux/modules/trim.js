import { createSlice } from '@reduxjs/toolkit';

import { trimApi } from '../api/trim';

const { matchPending, matchFulfilled, matchRejected } = trimApi.endpoints.trim;

// Requests go through trimApi (useTrimMutation); this slice keeps the list of
// trimmed files, across components, for DownloadTrim.
const trimSlice = createSlice({
  name        : 'trim',
  initialState: {
    list  : [],
    wips  : [],
    errors: []
  },

  reducers     : {},
  extraReducers: builder => {
    builder
      .addMatcher(matchPending, state => void (state.wips.push(state.wips.length)))
      .addMatcher(matchFulfilled, (state, { payload: { download, link } }) => {
        state.list.push({ download, link, name: link.split('/').slice(-1)[0] });
        state.wips.pop();
      })
      .addMatcher(matchRejected, (state, { payload, error }) => {
        state.errors.push(payload || error);
        state.wips.pop();
      });
  },

  selectors: {
    getList  : state => state.list,
    getWIPs  : state => state.wips,
    getErrors: state => state.errors
  }
});

export default trimSlice.reducer;

export const selectors = trimSlice.getSelectors();
