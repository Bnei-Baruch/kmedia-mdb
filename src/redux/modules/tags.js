import { createSlice } from '@reduxjs/toolkit';

import { tracePath, buildById } from '../../helpers/utils';
import { TOPICS_FOR_DISPLAY } from '../../helpers/consts';
import { actions as settings } from './settings';

const onReceiveTags = (state, { payload }) => {
  state.byId         = buildById(payload);
  state.roots        = payload.map(x => x.id);
  state.displayRoots = state.roots.filter(x => TOPICS_FOR_DISPLAY.indexOf(x) !== -1);
  state.loaded       = true;
};

const getTagById = state => id => state?.byId[id];

const tagsSlice = createSlice({
  name: 'tags',
  initialState: {
    loaded: false,
    byId: {},
    roots: [],
  },

  reducers: {
    receiveTags: onReceiveTags,
  },
  extraReducers: builder => {
    // No reset on ssrActions.prepare: the tree goes to the client with the
    // state, and the search page renders its results only once it is loaded.
    builder.addCase(settings.setUILanguage, state => void (state.loaded = false));
  },

  selectors: {
    getTagById,
    areTagsLoaded  : state => state.loaded,
    getTags        : state => state.byId,
    getRoots       : state => state.roots,
    getDisplayRoots: state => state.displayRoots,
    getPath        : state => source => tracePath(source, getTagById(state)),
    getPathByID    : state => {
      const _byId = getTagById(state);
      return id => tracePath(_byId(id), _byId);
    }
  }
});

export default tagsSlice.reducer;

export const { actions } = tagsSlice;

export const types = Object.fromEntries(new Map(
  Object.values(tagsSlice.actions).map(a => [a.type, a.type])
));

export const selectors = tagsSlice.getSelectors();

