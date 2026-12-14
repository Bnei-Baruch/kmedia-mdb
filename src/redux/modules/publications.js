import { createSlice } from '@reduxjs/toolkit';

import { actions as settingsActions } from './settings';

// Publishers (sqdata) and the blog posts search hits point at. The twitter
// and blog tabs and home's feeds are publicationsApi queries.
const initialState = {
  publishers: {
    byID: {}
  },
  blog      : {
    byID: {}
  }
};

const publicationsSlice = createSlice({
  name: 'publications',
  initialState,

  reducers     : {
    receivePublishers: (state, { payload }) => void (state.publishers.byID = payload.reduce((acc, val) => {
      acc[val.id] = val;
      return acc;
    }, {})),
    receivePosts     : (state, { payload: posts = [] }) => {
      posts.forEach(x => {
        state.blog.byID[`${x.blog}${x.wp_id}`] = x;
      });
    }
  },
  extraReducers: builder => {
    builder.addCase(settingsActions.setContentLanguages, state => {
      state.publishers.byID = {};
      state.blog.byID       = {};
    });
  },

  selectors: {
    getPublisherById: state => state.publishers.byID,
    getBlogPost     : (state, blog, id) => state.blog.byID[`${blog}${id}`]
  }
});

export default publicationsSlice.reducer;

export const { actions } = publicationsSlice;

export const selectors = publicationsSlice.getSelectors();
