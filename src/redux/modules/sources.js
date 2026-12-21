import { createSlice } from '@reduxjs/toolkit';

import { BS_TAAS } from '../../helpers/consts';
import { tracePath, buildById } from '../../helpers/utils';
import { actions as settings } from './settings';

const initialState = {
  byId: {},
  roots: [],
  loaded: false,
  uiLang: null
};

export const NotToFilter = [BS_TAAS];

const onChangeLanguage = () => ({ ...initialState });

export const groupRabash = [
  'IHYcOU8k', 'he3tEpLu', 'M53FJnYF', 'jXgT6Pa1', 'gzm3fAe8', 'L1OKGSxg',
  'O9a0iCL0', 'QpKRILZk', 'RVlfRn0W', '9nU3N2k2', 'rlfCtHnc', 'uJ34bVH5',
  'tuNiurqI', 'mVQJIMlj', 'VLuOsaN3', '0G3JOBRv', 'UAiHPiou', 'y5BKi0y2',
  'r0GUBxQQ', 'jmrf8Gud', 'HotkF4i5', 'aeUpX57j', 'oR4gtgR7', 'WhVeEvxC'
];

// Please note that hose translations were added to common.json files.
// Consider using common.json instead of this const.
const groupRabashTitle = {
  'en': 'Group Articles',
  'he': 'מאמרי החברה',
  'ru': 'Статьи о группе'
};

const setRabash = (sources, uiLang) => {
  const rb         = sources.find(el => el.id === 'rb');
  const rbArticles = rb.children.find(el => el.id === 'rQ6sIUZK').children;
  const rbLetters  = rb.children.find(el => el.id === 'b8SHlrfH').children;
  const children   = groupRabash.map(gr => {
    const item = rbArticles.find(el => el.id === gr) || rbLetters.find(el => el.id === gr);
    return { ...item, parent_id: 'grRABASH', id: `gr-${item.id}` };
  });
  rb.children.push({
    id: 'grRABASH',
    parent_id: 'rb',
    type: 'COLLECTION',
    name: groupRabashTitle[uiLang] || groupRabashTitle['en'],
    children
  });
};

export const setById = (sources, uiLang) => {
  setRabash(sources, uiLang);
  return buildById(sources);
};

const getSourceById = state => id => state.byId[id];

const sourcesSlice = createSlice({
  name: 'sources',
  initialState,

  reducers: {
    receiveSources: (state, { payload: { sources, uiLang } }) => {
      state.byId   = setById(sources, uiLang);
      state.loaded = true;
      state.roots  = sources?.map(x => x.id) || [];
      state.uiLang = uiLang;
    },
    // The tree as the server built it (server/sourcesTree.js): the same on every page, so it comes in its own,
    // cached file instead of with each page's data.
    hydrateSources: (state, { payload: { byId, roots, uiLang } }) => {
      state.byId   = byId;
      state.roots  = roots;
      state.loaded = true;
      state.uiLang = uiLang;
    }
  },
  extraReducers: builder => {
    builder
      .addCase(settings.setUILanguage, onChangeLanguage);
  },

  selectors: {
    getSourceById,
    areSourcesLoaded: state => state.loaded,
    getRoots        : state => state.roots,
    getPath         : state => {
      const _byId = getSourceById(state);
      return source => tracePath(source, _byId);
    },
    getPathByID     : state => {
      const _byId = getSourceById(state);
      return id => tracePath(_byId(id), _byId);
    }
  }
});

export default sourcesSlice.reducer;

export const { actions } = sourcesSlice;

export const types = Object.fromEntries(new Map(
  Object.values(sourcesSlice.actions).map(a => [a.type, a.type])
));

export const selectors = sourcesSlice.getSelectors();

